---
name: <name>
description: <what the skill holds or does, and when a session needs it, in the words a ticket would use. Third person, with plain words in place of an angle-bracket tag.>
---

# <name>

A skill takes one of two shapes. Each line prescribes one scenario and the action it calls for, as "When <scenario>, <action>." or "<Action> only when <condition>.", in the present tense; the section names the tool. A snippet lives as its own file under the skill's `references/`, linked from its line with a relative markdown link, and a fixed output comes from a template file there. `SKILL.md` holds prose, lists and links. Every term that is not plain English gets one Glossary line. A domain skill names only generic code and data.

## The domain shape

A domain skill lists a domain's traps as prescriptions: a bare `# <name>` title, one `## <tool or topic>` section per tool or topic with a `### Do` list, then the Glossary.

```markdown
## <tool or topic>

### Do

- When <scenario>, <action>: [references/<snippet>](references/<snippet>)
- <Action> only when <condition>.

## Glossary

- **<Term>** - <definition>.
```

## The procedure shape

A procedure skill is one a session runs step by step: the Input/Output line, then Steps, then a mode section when it has one (`## Under a /goal`, `## Upgrading`), Do and the Glossary.

```markdown
# <name>

Input: <what it takes>. Output: <what it hands back>.

## Steps

Copy this checklist into your first reply and tick each item as it lands:

- [ ] 1. <the step>
  - At <a stop condition>: <what to do>.
- [ ] 2. Report in the shape of [references/report.md](references/report.md).

## Do

- When <scenario>, <action>.
- <Action> only when <condition>.

## Glossary

- **<Term>** - <definition>.
```

## The sorting step

A step that sorts items names its scope, its classes and one action per class. Each class is a line `- <Class>: <definition>` and each action a line `- <Class>: <action>`, with the closing list under "Once this is done:".

```markdown
- [ ] 1. Take every <item> in <scope>.

  Categorise each <item> as:
  - <Class>: <definition>

  For each <item>, take this action:
  - <Class>: <action>

  Once this is done:
  - <the closing action>
```

documentation holds one `## <topic>` section per topic, each with a `### Do` list, then `## Validate`, a `- [ ]` checklist run against one file or section, then the Glossary; it has no Steps.
