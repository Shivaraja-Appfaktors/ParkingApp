Feature: Frontend: Book Reservation screen with time-window picker

  Scenario: Book Reservation page renders successfully
    Given the book-reservation app is running on port 6417
    When a GET request is made to the book-reservation route
    Then the book-reservation page returns 200 and contains "Book Reservation"

  Scenario: Parking Reservations navigation section is present
    Given the book-reservation app is running on port 6417
    When a GET request is made to the book-reservation route
    Then the book-reservation page returns 200 and contains "Parking Reservations"

  Scenario: Book Reservation navigation link is wired to the correct route
    Given the book-reservation app is running on port 6417
    When a GET request is made to the book-reservation route
    Then the book-reservation page returns 200 and contains "nav-book-reservation"
