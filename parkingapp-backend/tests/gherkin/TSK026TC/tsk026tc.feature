Feature: Backend: Parking lot and space maintenance API with schema

  Scenario: Create parking space returns 201 with active true and status Free
    Given a parking lot exists for space management tests
    When a POST request creates a parking space in that lot
    Then the parking management API responds with status 201
    And the created parking space is active with status Free

  Scenario: Create parking lot with duplicate name returns 409
    Given a parking lot named "North" exists for space management tests
    When a POST request creates a parking lot named "North"
    Then the parking management API responds with status 409

  Scenario: Deactivate parking space when status is Occupied returns 409
    Given an Occupied parking space exists for space management tests
    When a POST request deactivates that parking space
    Then the parking management API responds with status 409

  Scenario: List parking lots returns all lots
    Given two parking lots exist for space management tests
    When a GET request lists all parking lots
    Then the parking management API responds with status 200
    And the response body includes at least two parking lots
