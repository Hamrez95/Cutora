# spec-driven-development Specification

## Purpose
Establish a single versioned specification and acceptance workflow for Cutora development, enabling agents to resume without reconstructing the product from chat history.

## Requirements

### Requirement: Canonical specification workflow
Development SHALL use the official OpenSpec schema, tracked current specs and active change proposals, designs, delta specs and tasks, rather than a parallel SDD tree.

#### Scenario: An agent resumes a task
- **WHEN** an agent starts development on Cutora
- **THEN** it reads context, status, relevant capability and change before implementing and validates affected artifacts with OpenSpec.

### Requirement: Evidence based archive
An agent SHALL archive only accepted complete changes and preserve historical evidence, pending gates and GitHub issue IDs.

#### Scenario: A change has unverified native behavior
- **WHEN** Linux or service-level tests pass but native GUI or clean installation is not run
- **THEN** the relevant task remains unchecked and evidence is marked separately rather than archiving as complete.
