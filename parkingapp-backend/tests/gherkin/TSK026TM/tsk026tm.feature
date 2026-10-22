Feature: Backend: Available-spaces query and BookReservation API

  Scenario: Successful reservation creation for a valid future time window
    Given an active parking space exists for reservation tests
    When the reservations endpoint is called with a valid future time window and license plate
    Then the reservation API responds with status 201
    And the response body contains a reservation with status active

  Scenario: Validation failure when time window start is in the past
    Given no precondition is needed for past-window validation
    When the reservations endpoint is called with startTime in the past
    Then the reservation API responds with status 400

  Scenario: Overlap conflict returns 409 for a double-booked space
    Given an active parking space has an active reservation for a future time window
    When the reservations endpoint is called for the same space with an overlapping window
    Then the reservation API responds with status 409

  Scenario: Available-spaces query excludes spaces with overlapping reservations
    Given an active parking space has an active reservation for a future time window
    When the available-spaces endpoint is queried for that same time window
    Then the reservation API responds with status 200
    And the response data does not include the reserved space
