const fs = require('fs');
const path = require('path');

const responsiveUtils = `import {
  scale, moderateScale, verticalScale, wp, hp,
  SPACING, FONT_SIZE, ICON_SIZE, BORDER_RADIUS,
} from '../utils/responsive';`;

function processStyles(content) {
  // Common replacements for StyleSheet.create or inline styles
  
  // Padding and Margin
  content = content.replace(/(padding|margin)(Top|Bottom|Vertical):\s*(\d+)/g, "$1$2: verticalScale($3)");
  content = content.replace(/(padding|margin)(Left|Right|Horizontal):\s*(\d+)/g, "$1$2: scale($3)");
  content = content.replace(/(padding|margin):\s*(\d+)/g, "$1: scale($2)");
  
  // Width and Height
  content = content.replace(/width:\s*(\d+)/g, "width: scale($1)");
  content = content.replace(/height:\s*(\d+)/g, "height: verticalScale($1)");
  
  // Font Size
  content = content.replace(/fontSize:\s*(\d+)/g, "fontSize: moderateScale($1)");
  
  // Border Radius
  content = content.replace(/borderRadius:\s*(\d+)/g, "borderRadius: scale($1)");
  
  return content;
}

const timesheetPath = path.join(__dirname, 'frontend/src/screens/Timesheet/TimesheetScreen.tsx');
let timesheetContent = fs.readFileSync(timesheetPath, 'utf8');

// Insert import if not exists
if (!timesheetContent.includes('from \'../../utils/responsive\'')) {
  timesheetContent = timesheetContent.replace(
    "import CommonHeader from '../../components/CommonHeader';",
    "import CommonHeader from '../../components/CommonHeader';\nimport { scale, moderateScale, verticalScale, wp, hp } from '../../utils/responsive';"
  );
}

// For TimesheetScreen (inline styles)
// We will look for style={{...}} and replace inside
timesheetContent = timesheetContent.replace(/style={{([^}]+)}}/g, (match, p1) => {
  return `style={{${processStyles(p1)}}}`;
});

fs.writeFileSync(timesheetPath, timesheetContent);


const myProfilePath = path.join(__dirname, 'frontend/src/screens/MyProfileScreen.tsx');
let myProfileContent = fs.readFileSync(myProfilePath, 'utf8');

// For MyProfileScreen (StyleSheet)
// We will look for StyleSheet.create({ ... }) and replace inside
myProfileContent = myProfileContent.replace(/StyleSheet\.create\({([\s\S]+?)}\);/, (match, p1) => {
  return `StyleSheet.create({${processStyles(p1)}});`;
});

fs.writeFileSync(myProfilePath, myProfileContent);

console.log("Refactoring complete");
