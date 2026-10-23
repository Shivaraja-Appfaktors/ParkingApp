Feature: Frontend: Reservation List, Detail and Edit Reservation screens

  Scenario: Reservation List route returns 200 with Parking Reservations navigation
    Given the parkingapp-ui app is running on port 6417
    When a GET request is made to the reservation-list route
    Then the reservation-list page returns 200 and contains "Parking Reservations"

  Scenario: Reservations navigation link is wired to the reservation-list route
    Given the parkingapp-ui app is running on port 6417
    When a GET request is made to the reservation-list route
    Then the reservation-list page returns 200 and contains "nav-reservation-list"

  Scenario: Book Reservation link is accessible from the reservation list section
    Given the parkingapp-ui app is running on port 6417
    When a GET request is made to the reservation-list route
    Then the reservation-list page returns 200 and contains "nav-book-reservation"

  Scenario: Edit Reservation route returns 200
    Given the parkingapp-ui app is running on port 6417
    When a GET request is made to the edit-reservation route with id "test-id"
    Then the edit-reservation page returns 200 and contains "edit-reservation"
