Feature: Backend: Modify, cancel, honor and query reservations API with outbox

  Scenario: Honor active reservation returns 200 and writes outbox event
    Given an active reservation is prepared for management tests
    When the honor endpoint is called for the reservation
    Then the management API responds with status 200
    And the outbox contains a ReservationHonored event for the reservation

  Scenario: Cancel inactive reservation returns 409
    Given a cancelled reservation is prepared for management tests
    When the cancel endpoint is called for the reservation
    Then the management API responds with status 409

  Scenario: Modify reservation to overlapping window returns 409
    Given two active reservations exist on the same space for management tests
    When the modify endpoint moves the first reservation to an overlapping window
    Then the management API responds with status 409

  Scenario: Get reservation by id returns 200 with reservation details
    Given an active reservation is prepared for management tests
    When the get-by-id endpoint is called for the reservation
    Then the management API responds with status 200
    And the response body contains the reservation id

  Scenario: List reservations returns 200 with array
    Given an active reservation is prepared for management tests
    When the list reservations endpoint is called
    Then the management API responds with status 200
    And the response data is an array
