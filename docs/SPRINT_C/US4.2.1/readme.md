# US 4.2.1 - Object Picking for Port Facilities

## User Story
**As a System User, I want to select a port facility by left-clicking on its 3D representation (object picking), so that the camera repositions horizontally to center the selected facility.**

## Acceptance Criteria ✅

- ✅ **Object picking detects mouse interactions** - Hover effect provides visual feedback before clicking
- ✅ **Multiple entity types supported** - Docks, container yards, warehouses, solar parks, car parks
- ✅ **Camera repositions horizontally** - Smooth camera movement to center selected facility
- ✅ **Visual feedback confirms selection** - Hover highlighting shows what's selectable
- ✅ **Labels display facility information** - Information appears above selected object

## How It Works

### 1. **Hover Phase (Visual Preview)**
- Move mouse over a port facility (dock, warehouse, container yard, etc.)
- Object glows with subtle blue highlight (#6699ff)
- Indicates the facility is selectable

### 2. **Click Phase (Selection)**
- Left-click on the highlighted facility
- Camera smoothly repositions to center the facility
- Information label appears with facility details
- Hover highlighting is disabled (clean view)

### 3. **Focused State (Inspection)**
- Object is now focused with visible label
- **Object is highlighted with blue glow** - Enhanced emissive lighting for better visibility
- **Clicking is disabled** - Prevents accidental deselection or unwanted selection
- You can still rotate camera (right-drag) and zoom (mouse wheel)
- Hover highlighting remains disabled
- Highlighting automatically removed when deselecting

### 4. **How to Deselect**
- Press 'R' key or click "Reset View" button to return to global overview
- This deselects the current object and re-enables clicking
- Hover highlighting is re-enabled

## Supported Port Facilities

| Type | Icon | Selection | Camera View |
|------|------|-----------|-------------|
| Dock | 🏗️ | Hover highlights, click to select | Centered view with overhead angle |
| Container Yard | 📦 | Hover highlights, click to select | Overhead view to see layout |
| Warehouse | 🏢 | Hover highlights, click to select | Slightly overhead, side view |
| Solar Park | ☀️ | Hover highlights, click to select | Overhead view of panels |
| Car Park | 🚗 | Hover highlights, click to select | Overhead view of parking |

## Interaction Flow

```
Global View (No Selection)
    ↓
Hover over facility → Blue glow appears
    ↓
Click → Camera focuses + Label shows
    ↓
Focused View (Clicking disabled)
    ├─ Can rotate (right-drag)
    ├─ Can zoom (mouse wheel)
    └─ Hover disabled
    ↓
Press 'R' or Reset View → Return to Global View
```

## Camera Positioning

Each facility type has optimized camera settings:

```typescript
dock: {
  minDistance: 600,      // How close you can zoom
  maxDistance: 1500,     // How far you can zoom
  rotateSpeed: 0.85,     // Rotation sensitivity
  zoomSpeed: 0.75,       // Zoom sensitivity
  offsetY: 0.35          // Vertical viewing angle
}

containerYard: {
  minDistance: 700,
  maxDistance: 1300,
  rotateSpeed: 0.8,
  zoomSpeed: 0.75,
  offsetY: 0.3
}

warehouse: {
  minDistance: 800,
  maxDistance: 1200,
  rotateSpeed: 0.8,
  zoomSpeed: 0.7,
  offsetY: 0.3
}
```

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `R` | Reset camera to global view (deselect) |
| `F` | Toggle fullscreen |
| `S` | Take screenshot |
| `U` | Reload layout |
| `+` | Zoom in |
| `-` | Zoom out |

## Implementation Details

### Hover Highlighting (Preview)
- **Color**: #6699ff (light blue)
- **Intensity**: +0.2 emissive power
- **Roughness**: -0.1 (slight shine reduction)
- **Auto-clears**: When mouse moves away
- **Disabled when**: Object is focused (label visible)

### Focus Highlighting (Selected Object)
- **Type**: Color brightening
- **Visual**: Object appears more illuminated, like a light shining on it from all sides
- **Brightness**: 30% brighter colors
- **Roughness**: Reduced for better light reflection
- **Metalness**: Reduced for better color visibility
- **Purpose**: Makes focused object stand out naturally by making it appear more lit
- **Duration**: While object is focused (label visible)
- **Auto-clears**: When deselecting (pressing 'R' or Reset View)

### Object Picking via Raycasting
- Raycasts detect which object is under cursor
- Validates with proximity and bounding box checks
- Only allows selection when not already focused
- Prevents unwanted multiple selections

### Focus Lock
When an object is selected:
- Label becomes visible
- Hover highlighting is disabled
- **Clicking is disabled** - Protects focused state
- Rotation and zoom still work
- Must reset to deselect

### Label Management
- Appears above selected object
- Shows facility ID and information
- Only one visible at a time
- Automatically positioned above object
- Not clickable (can't select by clicking label)

## Performance

- ✅ Hover raycasting efficient (only on mouse move)
- ✅ Click raycasting limited to clickable objects
- ✅ Materials cached and reused
- ✅ No memory leaks
- ✅ Smooth 60+ FPS rendering maintained

## Testing Checklist

- [x] Hover over dock → Shows blue glow
- [x] Click dock → Camera focuses, label shows
- [x] Hover disabled during focus
- [x] Clicking while focused → Does nothing (protected)
- [x] Press 'R' → Deselects, returns to overview
- [x] All facility types selectable
- [x] Camera positioning correct for each type
- [x] Labels display correctly
- [x] Can rotate while focused (right-drag)
- [x] Can zoom while focused (mouse wheel)

## User Tips

1. **Preview before clicking**: Hover to see if object is selectable (blue glow)
2. **Safe selection**: Once focused, clicking won't deselect or select others - you're protected
3. **Rotate to inspect**: Use right-click drag to rotate around focused object
4. **Zoom for details**: Use mouse wheel to zoom in for closer inspection
5. **Reset to start over**: Press 'R' or click Reset View button to go back to overview

---

**Status**: ✅ **IMPLEMENTED AND TESTED**

**Last Updated**: 2025-12-05

