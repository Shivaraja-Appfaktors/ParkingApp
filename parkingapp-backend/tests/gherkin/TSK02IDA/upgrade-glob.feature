Feature: Upgrade glob from 10.5.0 to 14.0.2 in parkingapp-backend

  Scenario: glob 10.5.0 is not present in the backend lock file after the upgrade
    Given the TSK02IDA pnpm-lock.yaml is loaded
    When I scan the lock file for vulnerable glob versions
    Then glob 10.5.0 should not appear in the lock file

  Scenario: glob is pinned to version 14 or higher via pnpm overrides
    Given the TSK02IDA pnpm-lock.yaml is loaded
    When I check the lock file overrides section for glob
    Then glob should be overridden to version 14 or higher

  Scenario: the backend service builds without TypeScript errors after the glob upgrade
    Given the TSK02IDA backend dependencies are installed
    When I compile the TSK02IDA backend TypeScript sources
    Then the TypeScript compilation completes without errors
