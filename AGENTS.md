# AGENTS

<skills_system priority="1">

## Available Skills

<!-- SKILLS_TABLE_START -->
<usage>
When users ask you to perform tasks, check if any of the available skills below can help complete the task more effectively. Skills provide specialized capabilities and domain knowledge.

How to use skills:
- Invoke: Bash("mtskills read <skill-name>")
- The skill content will load with detailed instructions on how to complete the task
- Base directory provided in output for resolving bundled resources (references/, scripts/, assets/)

Usage notes:
- Only use skills listed in <available_skills> below
- Do not invoke a skill that is already loaded in your context
- Each skill invocation is stateless
</usage>

<available_skills>

<skill>
<name>wmb-clarifying-requirements</name>
<description>"Use when receiving vague or ambiguous requirements, when functionality boundaries are unclear, when concerned about requirement misunderstanding, or when needing to analyze impact on existing codebase before development starts"</description>
<location>project</location>
</skill>

<skill>
<name>wmb-finishing-development</name>
<description>"Use after completes all features with passing spec-review and quality-review. Performs: (1) holistic spec drift detection comparing implementation against DRAFT_SPEC and TECHNICAL_SPEC, reconciling and archiving documentation, (2) generating business-focused README files for all involved modules (not just new ones). Prerequisites: DRAFT_SPEC.md, TECHNICAL_SPEC.md, and feature/*.md files must exist."</description>
<location>project</location>
</skill>

<skill>
<name>wmb-subagent-driven-development</name>
<description>Execute implementation plans by dispatching one subagent per feature (not per task). Each subagent continuously executes all tasks within a feature, followed by spec compliance and code quality reviews. Use when: (1) Have clear implementation plans with feature-level organization, (2) Features are relatively independent, (3) Want same-session execution with review checkpoints.</description>
<location>project</location>
</skill>

<skill>
<name>wmb-technical-design</name>
<description>"Use when requirements are clarified but implementation approach is unclear, need to break down complex features before coding, or must create technical specifications for team collaboration"</description>
<location>project</location>
</skill>

</available_skills>
<!-- SKILLS_TABLE_END -->

</skills_system>
