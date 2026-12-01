# R56-T044 browser check

- Node: v24.7.0
- Playwright: 1.65.1
- Browser: 159.0.8154.6

## Input

```json
{
  "page": "multicol/basics/column-count.html",
  "actions": [
    "change CSS",
    "change CSS again",
    "Reset"
  ]
}
```

## Baseline

```json
{
  "initialization": "one inline script setup on page load",
  "perInputSectionReplacements": 1,
  "generatedContainerCountAfterRepeatedInput": 1,
  "defaultColumns": "3"
}
```

## Expected

```json
{
  "sectionReplacementsPerInput": 1,
  "generatedContainerCount": 1,
  "resetRestoresDefaultColumns": true,
  "duplicateEventEffects": false
}
```

## Actual

```json
{
  "browserVersion": "159.0.8154.6",
  "afterFirstInput": 1,
  "afterSecondInput": 2,
  "containerCountAfterRepeatedInput": 1,
  "afterReset": {
    "sectionWrites": 3,
    "defaultColumnCount": "3",
    "restoredEditor": true
  }
}
```

## Unexpected page errors

None.

## Result

Passed.
