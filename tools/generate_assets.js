import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const outputDir = path.join(projectRoot, 'public', 'assets', 'blender');
const pythonScript = path.join(__dirname, 'generate_assets.py');

let blenderCmd = 'blender';
let blenderIsWindowsExe = false;

if (process.platform === 'win32' || process.env.WSL_DISTRO_NAME) {
    // Look for the portable Blender in common user-writable locations
    const possiblePaths = [
        '/mnt/c/Users/55124152/Blender-portable/blender-5.3.0-windows-x64/blender.exe',
        '/mnt/c/Users/55124152/BlenderPortable/blender.exe',
        '/mnt/d/BlenderPortable/blender.exe',
        '/mnt/c/Users/55124152/Downloads/blender-4.2.1-windows-x64/blender.exe',
        // Fallback to standard installer paths just in case
        '/mnt/c/Program Files/Blender Foundation/Blender 4.5/blender.exe',
        '/mnt/c/Program Files/Blender Foundation/Blender 4.2/blender.exe'
    ];

    let found = false;
    for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
            blenderCmd = `"${p}"`;
            found = true;
            blenderIsWindowsExe = p.endsWith('.exe');
            break;
        }
    }

    if (!found) {
        console.warn("⚠️ Could not find a portable Blender.exe automatically. Please check the path in the script.");
    }
}

// Windows Blender can't resolve absolute WSL Linux paths (/home/...).
// Relative paths work via WSL interop cwd. On native Windows, absolute paths work fine.
const scriptArg = blenderIsWindowsExe
    ? path.relative(projectRoot, pythonScript)
    : `"${pythonScript}"`;

const outputArg = blenderIsWindowsExe
    ? path.relative(projectRoot, outputDir)
    : `"${outputDir}"`;

const command = `${blenderCmd} -b --python-exit-code 1 -P "${scriptArg}" -- "${outputArg}"`;

console.log(`Executing: ${command}\n`);

try {
    execSync(command, { stdio: 'inherit', cwd: projectRoot });

    // Sanity-check that outputs were actually created
    const expectedFiles = ['tree.glb', 'library.glb'];
    const missing = expectedFiles.filter(
        (f) => !fs.existsSync(path.join(outputDir, f))
    );

    if (missing.length > 0) {
        throw new Error(`Missing expected output files: ${missing.join(', ')}`);
    }

    console.log('\n✅ Asset generation successful.');
} catch (error) {
    console.error('\n❌ Asset generation failed.');
    console.error(error.message);
    process.exit(1);
}