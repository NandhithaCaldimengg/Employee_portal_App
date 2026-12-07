const fs = require('fs');

// Hermes compiler CLI receives flags, then `-out <outfile> <infile>`
const args = process.argv.slice(2);
const outIndex = args.indexOf('-out');

if (outIndex !== -1 && args.length > outIndex + 1) {
    const outFile = args[outIndex + 1];
    const inFile = args[outIndex + 2]; // In React Native, the input file always immediately follows the output file argument

    console.log(`\n[Mock Hermesc] Bypassing bytecode compilation due to missing Windows binaries in RN 0.84.`);
    console.log(`[Mock Hermesc] Copying JS plaintext directly to: ${outFile}\n`);

    // Copy the plaintext JS bundle to the output file.
    // The Hermes engine on the device will detect that it's plaintext (missing HBC header)
    // and will seamlessly parse and execute it at runtime!
    fs.copyFileSync(inFile, outFile);

    // Create a dummy source map to satisfy the React Native Gradle Plugin
    const mapFile = outFile + '.map';
    fs.writeFileSync(mapFile, '{"version":3,"sources":[],"names":[],"mappings":""}');
} else {
    console.error('[Mock Hermesc] Invalid arguments.');
    process.exit(1);
}
