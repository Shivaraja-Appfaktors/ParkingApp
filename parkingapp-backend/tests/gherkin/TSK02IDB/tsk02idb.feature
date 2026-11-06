Feature: Upgrade minimatch to 11.0.1 in parkingapp-backend

  Scenario: minimatch 11.x appears in backend lockfile with no vulnerable 9.0.9
    Given the parkingapp-backend pnpm-lock.yaml exists
    When I inspect the minimatch dependency entry
    Then minimatch version 11.x is present in pnpm-lock.yaml with no 9.0.9

  Scenario: backend service starts cleanly after minimatch upgrade
    Given minimatch has been upgraded to 11.x in the backend lockfile
    When I start the backend service with the upgraded dependencies
    Then the backend health endpoint responds with 200
