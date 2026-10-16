Feature: Backend: Scaffolding parkingapp-backend service shell

  Scenario: Health endpoint returns 200
    Given the backend service is running
    When a GET request is made to /health
    Then the response status is 200
    And the response body contains "status"

  Scenario: Protected route rejects unauthenticated request
    Given the backend service is running
    When a GET request is made to /api/parking-spaces without an Authorization header
    Then the response status is 401

  Scenario: Allowed origin is echoed in CORS response
    Given the backend service is running
    When an OPTIONS preflight request is made with Origin "http://localhost:6417"
    Then the response Access-Control-Allow-Origin header is "http://localhost:6417"
