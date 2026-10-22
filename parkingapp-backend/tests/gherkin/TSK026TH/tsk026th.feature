Feature: Backend: Check-in and check-out API with entry events

  Scenario: Check in vehicle to available space returns 201 with open entry
    Given an available parking space exists for vehicle entry tests
    When a POST request checks in a vehicle with a valid license plate to that space
    Then the vehicle entry API responds with status 201
    And the response body has entry status open with checkedInAt set

  Scenario: Check in vehicle with plate that already has an open entry returns 409
    Given a vehicle entry is already open for license plate "ABC123" in a parking space
    When a POST request checks in vehicle with license plate "ABC123" to any space
    Then the vehicle entry API responds with status 409

  Scenario: Check out open vehicle entry returns 200 with closed status
    Given an open vehicle entry exists for vehicle entry tests
    When a POST request checks out that vehicle entry
    Then the vehicle entry API responds with status 200
    And the response body has entry status closed with checkedOutAt set

  Scenario: Check out already closed vehicle entry returns 409
    Given a closed vehicle entry exists for vehicle entry tests
    When a POST request checks out that vehicle entry
    Then the vehicle entry API responds with status 409
