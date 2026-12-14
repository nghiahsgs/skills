# DEMO-1 Save confirmation

## Scenarios

```gherkin
Scenario: S1.1 A confirmation toast appears after saving
  Given the user has filled in the profile form
  When the user clicks Save
  Then a "Saved" toast appears within 1 second

Scenario: S1.2 An empty name is rejected
  Given the user cleared the name field
  When the user clicks Save
  Then an error "Name is required" is shown
```
