Feature: Frontend: Space Availability screen with status filters and change

  Scenario: Space Availability page renders with heading
    Given the space-availability app is running on port 6417
    When the space-availability page is fetched
    Then the space-availability page contains "Space Availability"

  Scenario: Filter controls are present on the Space Availability page
    Given the space-availability app is running on port 6417
    When the space-availability page is fetched
    Then the space-availability page contains "Status"

  Scenario: Status options are included in the Space Availability page HTML
    Given the space-availability app is running on port 6417
    When the space-availability page is fetched
    Then the space-availability page contains "Free"
