Feature: Upgrade tmp 0.2.6 to 0.2.7 in parkingapp-backend/pnpm-lock.yaml

  Scenario: tmp 0.2.6 is not present in the backend lock file after the upgrade
    Given the TSK02LH3 pnpm-lock.yaml is loaded
    When I scan the lock file for the vulnerable tmp version
    Then tmp@0.2.6 should not appear in the lock file

  Scenario: tmp is pinned to version 0.2.7 via pnpm overrides
    Given the TSK02LH3 pnpm-lock.yaml is loaded
    When I check the lock file overrides section for tmp
    Then tmp should be overridden to version 0.2.7

  Scenario: the backend service builds without TypeScript errors after the tmp upgrade
    Given the TSK02LH3 backend dependencies are installed
    When I compile the TSK02LH3 backend TypeScript sources
    Then the TypeScript compilation completes without errors for TSK02LH3
