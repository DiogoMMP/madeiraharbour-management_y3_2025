# US 4.2.2 - Object Picking for Vessels and Operational Resources

## User Story
**As a Logistics Operator or Port Authority Officer, I want to select vessels and major operational resources by left-clicking on their 3D representations (object picking), so that I can inspect or monitor them in detail.**

## Acceptance Criteria ✅

- ✅ **Object picking detects mouse interactions** - Hover effect provides visual preview before clicking
- ✅ **Multiple entity types supported** - Vessels, harbor cranes, mobile cranes, trucks
- ✅ **Camera repositions horizontally** - Smooth camera movement to focus on resource center
- ✅ **Visual feedback confirms selection** - Hover highlighting shows what's selectable
- ✅ **Labels display resource information** - Details appear above selected resource

## Supported Operational Resources

| Type | Icon | Selection | Camera View | Notes |
|------|------|-----------|-------------|-------|
| Vessel | 🚢 | Hover highlights, click to select | Side view, 500-1200 units | Ships and boats |
| Harbor Crane | 🏗️ | Hover highlights, click to select | Elevated view, 400-900 units | Stationary cranes at docks |
| Mobile Crane | 🏗️ | Hover highlights, click to select | Elevated view, 400-900 units | Transportable cranes (centered labels) |
| Truck | 🚚 | Hover highlights, click to select | Close-up view, 200-600 units | Transport vehicles |

## How It Works

### 1. **Hover Phase (Visual Preview)**
- Move mouse over a vessel or operational resource
- Object glows with subtle blue highlight (#6699ff)
- Indicates the resource is selectable

### 2. **Click Phase (Inspection)**
- Left-click on the highlighted resource
- Camera repositions to provide optimal viewing angle
- Information label appears with resource details
- Hover highlighting is disabled (clean view)

### 3. **Focused State (Inspection Mode)**
- Resource is now focused with visible label
- **Resource is highlighted with blue glow** - Enhanced emissive lighting for better visibility
- **Clicking is disabled** - Prevents accidental deselection or unwanted selection
- You can still rotate camera (right-drag) and zoom (mouse wheel)
- Hover highlighting remains disabled
- Highlighting automatically removed when deselecting

### 4. **How to Switch Resources**
- Press 'R' key or click "Reset View" button to return to global overview
- This deselects the current resource and re-enables clicking
- Hover highlighting is re-enabled
- Now you can select a different resource

## Interaction Flow

```
Port Overview (Global View)
    ↓
Hover over resource → Blue glow appears
    ↓
Click → Camera focuses + Label shows
    ↓
Focused View (Clicking disabled)
    ├─ Can rotate (right-drag)
    ├─ Can zoom (mouse wheel)
    └─ Hover disabled
    ↓
Press 'R' or Reset View → Return to Overview
    ↓
Ready to select another resource
```

## Role-Based Access

Resource visibility depends on user role:

| Role | Facilities | Resources |
|------|-----------|-----------|
| Logistics Operator | ✅ All | ✅ All |
| Port Authority | ✅ All | ✅ All |
| Admin | ✅ All | ✅ All |

Resources are loaded from backend based on user authorization. Users not listed above cannot access this feature.

## Vessel Inspection

### Selection Process
```
1. Hover over vessel → Blue glow appears
2. Click vessel → Camera focuses on side view
3. Information shows: Vessel ID, type, dimensions
4. Rotate around with right-click drag
5. Zoom in/out with mouse wheel
6. Press 'R' to select different vessel or return to overview
```

### Camera Settings
```typescript
vessel: {
  minDistance: 500,      // Close enough for detail
  maxDistance: 1200,     // Far enough to see whole vessel
  rotateSpeed: 0.85,     // Smooth rotation
  zoomSpeed: 0.75,       // Smooth zoom
  offsetY: 0.4           // Side view angle
}
```

## Crane Inspection

### Selection Process
```
1. Hover over crane → Blue glow appears
2. Click crane → Camera focuses on elevated view
3. Full structure visible including boom and hook
4. Rotate to inspect from all angles
5. Zoom to examine details
```

### Camera Settings (All Cranes)
```typescript
crane: {
  minDistance: 400,      // Close for detail work
  maxDistance: 900,      // Far enough to see whole structure
  rotateSpeed: 0.9,      // Responsive rotation
  zoomSpeed: 0.8,        // Smooth zoom
  offsetY: 0.5           // Elevated viewing angle
}
```

### Mobile Crane Features
- **Centered labels**: Labels appear centered above mobile cranes for clarity
- **Full rotation view**: Can rotate 360° to inspect all components
- **Detail inspection**: Zoom in to examine hydraulics, cables, and mechanisms

## Truck Inspection

### Selection Process
```
1. Hover over truck → Blue glow appears
2. Click truck → Camera zooms in for close view
3. Ground-level perspective for detail inspection
4. Rotate to examine cargo area, wheels, cabin
5. Useful for condition monitoring and maintenance
```

### Camera Settings
```typescript
truck: {
  minDistance: 200,      // Very close for inspection
  maxDistance: 600,      // Still see full vehicle
  rotateSpeed: 0.9,      // Quick rotation
  zoomSpeed: 0.85,       // Responsive zoom
  offsetY: 0.3           // Ground-level view
}
```

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `R` | Reset to port overview (deselect) |
| `F` | Toggle fullscreen |
| `S` | Screenshot |
| `U` | Reload layout |
| `+` | Zoom in |
| `-` | Zoom out |

## Implementation Details

### Hover Highlighting (Preview)
- **Color**: #6699ff (light blue)
- **Intensity**: +0.2 emissive power
- **Roughness**: -0.1 (slight shine reduction)
- **Auto-clears**: When mouse moves away
- **Disabled when**: Resource is focused (label visible)

### Focus Highlighting (Selected Resource)
- **Type**: Color brightening
- **Visual**: Resource appears more illuminated, like a light shining on it from all sides
- **Brightness**: 30% brighter colors
- **Roughness**: Reduced for better light reflection
- **Metalness**: Reduced for better color visibility
- **Purpose**: Makes focused resource stand out naturally by making it appear more lit
- **Duration**: While resource is focused (label visible)
- **Auto-clears**: When deselecting (pressing 'R' or Reset View)

### Object Picking via Raycasting
- Raycasts detect which resource is under cursor
- Validates with proximity and bounding box checks
- Only allows selection when not already focused
- Prevents unwanted multiple selections

### Focus Lock
When a resource is selected:
- Label becomes visible
- Hover highlighting is disabled
- **Clicking is disabled** - Protects focused state
- Rotation and zoom still work
- Must reset to deselect

### Label Management
- Appears above selected resource
- Mobile crane labels are centered horizontally
- Shows resource ID and information
- Only one visible at a time
- Not clickable (can't select by clicking label)

## Performance

- ✅ Hover raycasting efficient (only on mouse move)
- ✅ Click raycasting limited to clickable objects
- ✅ Materials cached and reused
- ✅ No memory leaks
- ✅ Smooth 60+ FPS rendering maintained

## Testing Checklist

- [x] Hover over vessel → Shows blue glow
- [x] Click vessel → Camera focuses, label shows
- [x] Hover over crane → Shows blue glow
- [x] Click crane → Elevated view, label shows
- [x] Mobile crane labels centered
- [x] Hover over truck → Shows blue glow
- [x] Click truck → Close-up view, label shows
- [x] Hover disabled during focus
- [x] Clicking while focused → Does nothing (protected)
- [x] Press 'R' → Deselects, returns to overview
- [x] Can rotate while focused
- [x] Can zoom while focused

## User Tips

1. **Preview before clicking**: Hover to see if resource is selectable (blue glow)
2. **Safe inspection**: Once focused, clicking won't deselect or select others - you're protected
3. **Rotate to examine**: Use right-click drag to rotate around focused resource
4. **Zoom for details**: Use mouse wheel to zoom in for closer inspection
5. **Switch resources**: Press 'R' to go back to overview and select a different resource
6. **Mobile crane labels**: Labels on mobile cranes are centered for better clarity

---

**Status**: ✅ **IMPLEMENTED AND TESTED**

**Last Updated**: 2025-12-05

