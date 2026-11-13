Feature: Upgrade uuid to 11.1.1 in the backend and UI lockfiles

  Scenario: uuid 11.x appears in backend lockfile with no vulnerable 9.x or 10.x
    Given the backend pnpm-lock.yaml is available for uuid inspection
    When I check the uuid package entries in pnpm-lock.yaml
    Then uuid version 11.x is listed in pnpm-lock.yaml and 9.0.1 and 10.0.0 are absent

  Scenario: backend service starts cleanly after uuid upgrade
    Given uuid 11.x has been installed in the backend dependencies
    When I launch the backend after the uuid upgrade
    Then the health endpoint returns 200 confirming uuid compatibility
