Feature: Upgrade zod from 3.25.76 to 4.6.6 in parkingapp-backend/pnpm-lock.yaml

  Scenario: Backend health check with upgraded zod
    Given the zod-upgraded backend is running with MOCK_INFRA enabled
    When a GET request is made to the health endpoint
    Then the health response status is 200 and body contains status ok

  Scenario: Zod validates a valid parking lot creation request
    Given the zod-upgraded backend is running with MOCK_INFRA enabled
    When a POST request is sent to parking-lots with name "Test Lot"
    Then the parking-lots response status is 201

  Scenario: Zod rejects an invalid request with missing required field
    Given the zod-upgraded backend is running with MOCK_INFRA enabled
    When a POST request is sent to parking-lots with an empty body
    Then the parking-lots response status is 400 and body contains error
