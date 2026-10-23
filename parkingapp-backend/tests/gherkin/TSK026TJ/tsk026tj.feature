Feature: Backend: List, search and get vehicle entries API

  Scenario: List vehicle entries with status filter returns only closed entries
    Given open and closed vehicle entries exist in the mock store
    When the list endpoint is called with status filter "closed"
    Then the list response is 200 and all returned entries have status "closed"

  Scenario: List vehicle entries with invalid page size returns 400
    Given the vehicle entry list-search service is running
    When the list endpoint is called with pageSize 1000
    Then the list response is 400

  Scenario: Search vehicle entries by license plate returns the matching entry
    Given a vehicle entry for plate "TEST01" exists in the mock store
    When the search endpoint is called with licensePlate "TEST01"
    Then the search response is 200 and includes an entry for plate "TEST01"

  Scenario: Search vehicle entries with date range end before start returns 400
    Given the vehicle entry list-search service is running
    When the search endpoint is called with dateFrom after dateTo
    Then the search response is 400

  Scenario: Get vehicle entry by unknown id returns 404
    Given the vehicle entry list-search service is running
    When the get-by-id endpoint is called with a random non-existent uuid
    Then the get-by-id response is 404
