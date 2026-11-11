Feature: Upgrade body-parser from 1.20.8 to 1.20.9 in parkingapp-backend

  Scenario: body-parser 1.20.9 appears in backend lockfile with no vulnerable 1.20.8
    Given the parkingapp-backend pnpm-lock.yaml exists for body-parser upgrade
    When I inspect the body-parser dependency entry in the lockfile
    Then body-parser 1.20.9 is present in pnpm-lock.yaml with no 1.20.8

  Scenario: backend service starts cleanly after body-parser upgrade
    Given body-parser has been upgraded to 1.20.9 in the backend lockfile
    When I start the backend service after body-parser upgrade
    Then the backend health endpoint responds 200 after body-parser upgrade
