Feature: Upgrade tmp to 0.2.6 in the backend and UI lockfiles

  Scenario: tmp 0.2.6 appears in backend lockfile with no vulnerable 0.2.3
    Given the parkingapp-backend pnpm-lock.yaml exists for the tmp upgrade check
    When I inspect the tmp dependency entry in the backend lockfile
    Then tmp version 0.2.6 or higher is present in pnpm-lock.yaml with no vulnerable 0.2.3

  Scenario: backend service starts cleanly after tmp upgrade
    Given tmp has been upgraded to 0.2.6 in the backend pnpm lockfile
    When I start the backend service after the tmp dependency upgrade
    Then the backend health endpoint responds with status 200 after tmp upgrade

  Scenario: tmp 0.2.6 or higher appears in UI lockfile with no vulnerable 0.2.3
    Given the parkingapp-ui package-lock.json exists for the tmp upgrade check
    When I inspect the tmp dependency in the UI package-lock.json
    Then tmp version 0.2.6 or higher is resolved in the UI package-lock.json with no vulnerable 0.2.3
