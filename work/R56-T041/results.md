# R56-T041 browser check

- Node: v24.7.0
- Playwright: 1.65.1
- Browser: 159.0.8154.6

## Input

```json
{
  "page": "shapes/overview/box.html",
  "sequence": [
    "CSS editor",
    "HTML editor",
    "Reset"
  ],
  "keyboardActivation": "Enter"
}
```

## Baseline

```json
{
  "focusOrder": [
    ".playable-css",
    "#code",
    "#reset"
  ],
  "editorAccessibleNames": null,
  "focusOutline": "browser default auto outline, 1px on each control",
  "positiveTabindexCount": 0
}
```

## Expected

```json
{
  "focusOrder": [
    "CSS editor",
    "HTML editor",
    "Reset"
  ],
  "focusVisible": true,
  "positiveTabindexCount": 0,
  "keyboardResetRestoresDefaultShape": true
}
```

## Actual

```json
{
  "browserVersion": "159.0.8154.6",
  "focusOrder": [
    "CSS editor",
    "HTML editor",
    "Reset"
  ],
  "focusRings": [
    {
      "outlineStyle": "auto",
      "outlineWidth": "1px"
    },
    {
      "outlineStyle": "auto",
      "outlineWidth": "1px"
    },
    {
      "outlineStyle": "auto",
      "outlineWidth": "1px"
    }
  ],
  "positiveTabindexCount": 0,
  "editedShapeColor": "rgb(255, 165, 0)",
  "resetFocused": true,
  "restored": {
    "cssContainsDefault": true,
    "shapeColor": "rgb(102, 51, 153)"
  }
}
```

## Unexpected page errors

None.

## Result

Passed.
