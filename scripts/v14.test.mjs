// Exercise the real system methods against small stand-ins for the Foundry API.
// These fast checks do not start a server or touch world data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
import ts from 'typescript';

class DataFieldOperator {}
class ForcedDeletion extends DataFieldOperator {}
let opened;
class ApplicationV2 {
    static PARTS = {};
    element = { querySelector: () => ({}) };
    render() {
        opened = this;
    }
    close() {}
}
const foundry = {
    applications: {
        api: { ApplicationV2 },
        ux: { FormDataExtended: class {} },
    },
    utils: {
        isEmpty: (obj) => !Object.keys(obj).length,
        deepClone: structuredClone,
        mergeObject: Object.assign,
    },
    data: {
        operators: { DataFieldOperator, ForcedDeletion },
        validation: {
            DataModelValidationFailure: class {
                fields = {};
            },
        },
        fields: {
            ObjectField: class {
                constructor(options) {
                    this.options = options;
                }
            },
            SchemaField: {
                reconstructOperator(data, key, value) {
                    if (value?.['__$OPERATOR$__'] === 'ForcedDeletion')
                        data[key] = new ForcedDeletion();
                },
            },
        },
    },
};

// Load the selected TypeScript modules without booting the entire system.
function load(file, dependencies = {}, globals = {}) {
    const source = readFileSync(
        new URL('../src/system/' + file + '.ts', import.meta.url),
        'utf8',
    );
    const { outputText } = ts.transpileModule(source, {
        compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.CommonJS,
        },
    });
    const exports = {};
    const localRequire = (id) => {
        if (!Object.hasOwn(dependencies, id))
            throw Error('Missing fixture for ' + id);
        return dependencies[id];
    };
    compileFunction(
        outputText,
        ['exports', 'require', 'foundry', ...Object.keys(globals)],
        {
            filename: file + '.ts',
        },
    )(exports, localRequire, foundry, ...Object.values(globals));
    return exports;
}

const collection = load('data/fields/collection', {
    './operators': load('data/fields/operators'),
});
const { CollectionField, RecordCollection } = collection;
const itemTypes = { TalentTree: load('types/item/talent-tree') };
const tree = load('utils/talent-tree', { '@system/types/item': itemTypes });
const { EditNodePrerequisiteDialog: Editor } = load(
    'applications/item/dialogs/talent-tree/edit-node-prerequisite',
    {
        '@system/types/item': itemTypes,
        '@system/data/fields/collection': collection,
        '@system/applications/component-system': {
            ComponentHandlebarsApplicationMixin: (base) => base,
        },
    },
);
const pair = () =>
    new RecordCollection([
        ['a', { id: 'a' }],
        ['b', { id: 'b' }],
    ]);

for (const [type, field] of Object.entries({
    talent: 'talents',
    goal: 'goals',
    ancestry: 'ancestries',
    culture: 'cultures',
    power: 'powers',
})) {
    test(
        '3.2 editor deletes one ' +
            type +
            ' option without touching its sibling',
        async () => {
            const rule = { type, id: 'r', [field]: pair() };
            const node = { id: 'n', prerequisites: new Map([['r', rule]]) };
            let update;
            await Editor.show(
                {
                    uuid: 'Item.test',
                    update: (data) => {
                        update = data;
                    },
                },
                node,
                rule,
            );
            opened.data[field].delete('a');
            assert.equal(
                rule[field].has('a'),
                true,
                'the draft must be independent',
            );
            Editor.DEFAULT_OPTIONS.actions.update.call(opened);
            const path = 'system.nodes.n.prerequisites.r.' + field;
            assert.ok(update[path + '.a'] instanceof ForcedDeletion);
            assert.deepEqual(Object.keys(update[path]), ['b']);
            assert.ok(!Object.keys(update).some((key) => key.includes('-=')));
        },
    );
}

test('3.2 accepts alternatives within a rule and requires all rules', () => {
    const actor = {
        system: {
            level: 2,
            skills: { first: { rank: 1 }, second: { rank: 3 } },
        },
    };
    const skill = {
        type: 'skill',
        skills: [
            { key: 'first', value: 2 },
            { key: 'second', value: 3 },
        ],
    };
    const rules = [skill, { type: 'level', level: 2 }];
    assert.equal(tree.characterMeetsTalentPrerequisites(actor, rules), true);
    actor.system.level = 1;
    assert.equal(tree.characterMeetsTalentPrerequisites(actor, rules), false);
    actor.system.skills.second.rank = 1;
    assert.equal(tree.characterMeetsPrerequisiteRule(actor, skill), false);
});

test('removing a managed link drops just that talent, then the last rule', () => {
    const talents = pair();
    const from = {
        id: 'x',
        type: 'talent',
        connections: new Map([['y', { prerequisiteId: 'r' }]]),
        prerequisites: new Map([['r', { id: 'r', talents }]]),
    };
    const to = { id: 'y', type: 'talent', talentId: 'a' };
    const sheet = {
        system: { nodes: [from, to] },
        update: (patch) => patch['system.nodes.x'],
    };
    const changes = tree.removeConnection('x', 'y', sheet);
    assert.ok(changes['connections.y'] instanceof ForcedDeletion);
    assert.ok(changes['prerequisites.r.talents.a'] instanceof ForcedDeletion);
    assert.equal(changes['prerequisites.r'], undefined);
    talents.delete('b');
    assert.ok(
        tree.removeConnection('x', 'y', sheet)['prerequisites.r'] instanceof
            ForcedDeletion,
    );
});

test('serialized v14 and legacy deletions survive diff and commit', () => {
    const field = new CollectionField({});
    for (const change of [
        { a: { __$OPERATOR$__: 'ForcedDeletion' } },
        { '-=a': null },
    ]) {
        const source = { items: pair().toJSON() };
        const state = { source: structuredClone(source), diff: {} };
        field._cleanType(change);
        field._updateDiff('items', change, {}, state);
        assert.ok(state.diff.items.a instanceof ForcedDeletion);
        field._updateCommit(
            source,
            'items',
            state.source.items,
            state.diff.items,
            {},
        );
        assert.deepEqual(source.items, { b: { id: 'b' } });
    }
});

test('v14 preserves public, GM, blind, and self roll visibility', () => {
    let current;
    const game = {
        settings: {
            settings: new Set(['core.messageMode']),
            get: () => current,
        },
    };
    const modes = load('utils/roll-mode', {}, { game });
    for (const mode of ['public', 'gm', 'blind', 'self']) {
        current = mode;
        const legacy = mode + 'roll';
        assert.equal(modes.getDefaultRollMode(), legacy);
        assert.deepEqual(modes.messageModeOptions(legacy), {
            messageMode: mode,
        });
        let applied;
        modes.applyRollModeToMessage(
            {
                applyMode: (v) => {
                    applied = v;
                },
            },
            legacy,
        );
        assert.equal(applied, mode);
    }
    assert.deepEqual(modes.messageModeOptions('roll'), {});
});

test('effect formula resolves before stacking and leaves the original intact', () => {
    class Roll {
        constructor(key, data) {
            this.total = data[key.slice(1)];
        }
        evaluateSync() {
            return this;
        }
    }
    class ActiveEffect {
        static applyChange(target, change) {
            return change.value;
        }
    }
    const changes = load(
        'utils/changes',
        { '@system/data/item/misc/change': {} },
        { Roll },
    );
    const { CosmereActiveEffect } = load(
        'documents/active-effect',
        {
            '@system/utils/changes': changes,
            '@system/types/cosmere': {},
        },
        { ActiveEffect },
    );
    const change = { value: '@rank', effect: { isStackable: true, stacks: 2 } };
    const actor = { getRollData: () => ({ rank: 3 }) };
    assert.equal(CosmereActiveEffect.applyChange(actor, change), '( 3 ) * 2');
    assert.equal(change.value, '@rank');
    change.effect.isStackable = false;
    assert.equal(
        CosmereActiveEffect.applyChange(actor, change, {
            replacementData: { rank: 4 },
        }),
        '4',
    );
});

test('adversary skill editor keeps the limited visibility settings and observer check', async () => {
    const adversary = { skills: false };
    const user = {};
    class Parent extends ApplicationV2 {
        _prepareContext() {
            return { baseContext: true };
        }
    }
    const { ConfigureSkillsDialog } = load(
        'applications/actor/dialogs/configure-skills',
        {
            '@src/system/utils/templates': { TEMPLATES: {} },
            '@system/applications/component-system': {
                ComponentHandlebarsApplicationMixin: () => Parent,
            },
            '../../ownership-visibility-menu': {
                getOwnershipVisibility: () => ({ limited: { adversary } }),
            },
        },
        {
            game: { user },
            CONFIG: { COSMERE: { attributeGroups: { physical: {} } } },
            CONST: { DOCUMENT_OWNERSHIP_LEVELS: { OBSERVER: 2 } },
        },
    );
    for (const canObserve of [false, true]) {
        const actor = {
            uuid: 'Actor.a',
            testUserPermission(u, level) {
                assert.equal(u, user);
                assert.equal(level, 2);
                return canObserve;
            },
        };
        await ConfigureSkillsDialog.show(actor);
        const context = await opened._prepareContext();
        assert.equal(context.visibility.limited, adversary);
        assert.equal(context.isObserver, canObserve);
        assert.equal(context.baseContext, true);
    }
});
