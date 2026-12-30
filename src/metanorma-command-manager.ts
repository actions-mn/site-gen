import { exec } from '@actions/exec';
import { info, warning, exportVariable } from '@actions/core';
import type { IMetanormaSettings } from './metanorma-settings.js';
import {
  Version,
  MINIMUM_MODERN_VERSION,
  MINIMUM_CHANGED_SINCE_VERSION
} from './version-helper.js';
import type { ExecListeners } from '@actions/exec';

export class MetanormaCommandManager {
  constructor(private readonly settings: IMetanormaSettings) {}

  async getVersion(): Promise<Version> {
    const cmd = this.getCommand();
    let output = '';

    const versionCmd = this.settings.useBundler
      ? ['bundle', 'exec', cmd, '--version']
      : [cmd, '--version'];

    await exec(versionCmd[0], versionCmd.slice(1), {
      listeners: {
        stdout: (data: Buffer) => {
          output += data.toString();
        },
        stderr: (data: Buffer) => {
          output += data.toString();
        }
      }
    });

    // Search for version in all output (stdout + stderr)
    // The version line appears like: "Metanorma 2.2.9"
    const lines = output.split('\n');
    for (const line of lines) {
      const match = line.match(/Metanorma\s+(\d+\.\d+\.\d+)/);
      if (match) {
        return Version.parse(match[1]);
      }
    }

    throw new Error(
      `Failed to parse metanorma version from output:\n${output}`
    );
  }

  async getSiteGenerateCommand(
    version: Version,
    outputDir: string,
    configFile: string
  ): Promise<string[]> {
    const cmd = this.getCommand();
    const args: string[] = [
      'site',
      'generate',
      '.',
      '-o',
      outputDir,
      '-c',
      configFile
    ];

    // Add version-aware flags
    if (this.settings.strict) {
      args.push('--strict');
    }

    if (!this.settings.progress) {
      args.push('--no-progress');
    }

    if (this.settings.agreeToTerms) {
      args.push('--agree-to-terms');
    }

    // Incremental site generation (version-dependent)
    if (this.settings.changedSince) {
      if (version.gte(MINIMUM_CHANGED_SINCE_VERSION)) {
        args.push('--changed-since', this.settings.changedSince);
      } else {
        warning(
          `changed-since requires metanorma >= ${MINIMUM_CHANGED_SINCE_VERSION.toString()} ` +
            `(found ${version.toString()}); rebuilding all documents`
        );
      }
    }

    // Font installation flags (version-dependent)
    if (this.settings.installFonts) {
      if (version.lt(MINIMUM_MODERN_VERSION)) {
        args.push('--no-no-install-fonts');
      } else {
        args.push('--install-fonts');
      }
    } else {
      args.push('--no-install-fonts');
    }

    if (this.settings.continueWithoutFonts) {
      args.push('--continue-without-fonts');
    } else {
      args.push('--no-continue-without-fonts');
    }

    return [cmd, ...args];
  }

  async execute(version: Version): Promise<void> {
    const cmdArray = await this.getSiteGenerateCommand(
      version,
      this.settings.outputDir,
      this.settings.configFile
    );

    info(`Executing: ${cmdArray.join(' ')}`);

    const workDir = this.settings.sourcePath;

    // Prepare listeners with timestamp support
    const listeners: ExecListeners = this.settings.timestamps
      ? this.createTimestampListeners()
      : {};

    if (this.settings.useBundler) {
      await exec('bundle', ['exec', ...cmdArray], {
        cwd: workDir,
        listeners
      });
    } else {
      await exec(cmdArray[0], cmdArray.slice(1), {
        cwd: workDir,
        listeners
      });
    }

    // Export command and flags to GITHUB_ENV for debugging (like v1)
    const cmd = this.getCommand();
    exportVariable('METANORMA_CMD', cmd);
    const flags = cmdArray.slice(1).join(' ');
    exportVariable('METANORMA_FLAGS', flags);
  }

  private getCommand(): string {
    // Under bundler the command must be the gem binstub name: bundler
    // resolves `metanorma` to the `metanorma.bat` wrapper RubyGems
    // generates on Windows, and there is no `metanorma.exe`. The .exe
    // suffix only applies to the standalone metanorma distribution.
    if (this.settings.useBundler) {
      return 'metanorma';
    }
    const isWindows = process.platform === 'win32';
    return isWindows ? 'metanorma.exe' : 'metanorma';
  }

  private createTimestampListeners(): ExecListeners {
    const addTimestamp = (data: Buffer): string => {
      const lines = data.toString().split('\n');
      return lines
        .filter((line: string) => line !== '')
        .map(
          (line: string) =>
            `${new Date().toISOString().replace('T', ' ').substring(0, 19)} - ${line}`
        )
        .join('\n');
    };

    return {
      stdout: (data: Buffer) => {
        process.stdout.write(addTimestamp(data));
      },
      stderr: (data: Buffer) => {
        process.stderr.write(addTimestamp(data));
      }
    };
  }
}
