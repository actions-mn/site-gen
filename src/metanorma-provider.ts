import { info, setOutput } from '@actions/core';
import { resolve } from 'path';
import { directoryExistsSync } from './fs-helper.js';
import type { IMetanormaSettings } from './metanorma-settings.js';
import { MetanormaCommandManager } from './metanorma-command-manager.js';

export async function getSource(settings: IMetanormaSettings): Promise<void> {
  // Validate paths
  const absoluteSourcePath = resolve(
    settings.workspacePath,
    settings.sourcePath
  );
  if (!directoryExistsSync(absoluteSourcePath, true)) {
    throw new Error(`Source path does not exist: ${absoluteSourcePath}`);
  }

  // Create command manager
  const commandManager = new MetanormaCommandManager(settings);

  // Get version
  const version = await commandManager.getVersion();
  settings.metanormaVersion = version.toString();
  info(`Metanorma version: ${version}`);

  // Execute
  await commandManager.execute(version);

  // Set outputs
  setOutput('site-path', resolveSitePath(settings));
  setOutput('config-used', resolveConfigPath(settings));
  setOutput('metanorma-version', version.toString());
  info('Metanorma site generation completed successfully');
}

/**
 * Resolve the generated site directory. metanorma runs with cwd set to
 * sourcePath, so output-dir is relative to sourcePath.
 */
export function resolveSitePath(settings: IMetanormaSettings): string {
  return resolve(
    settings.workspacePath,
    settings.sourcePath,
    settings.outputDir
  );
}

/**
 * Resolve the configuration file that was used. It is relative to sourcePath
 * because metanorma runs with cwd set to sourcePath.
 */
export function resolveConfigPath(settings: IMetanormaSettings): string {
  return resolve(
    settings.workspacePath,
    settings.sourcePath,
    settings.configFile
  );
}
