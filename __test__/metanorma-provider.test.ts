import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setOutput, info } from '@actions/core';
import {
  getSource,
  resolveSitePath,
  resolveConfigPath
} from '../src/metanorma-provider.js';
import type { IMetanormaSettings } from '../src/metanorma-settings.js';
import { Version } from '../src/version-helper.js';

const { getVersion, execute } = vi.hoisted(() => ({
  getVersion: vi.fn(async () => Version.parse('1.19.6')),
  execute: vi.fn(async () => undefined)
}));

vi.mock('../src/metanorma-command-manager.js', () => ({
  MetanormaCommandManager: class {
    getVersion = getVersion;
    execute = execute;
  }
}));

vi.mock('../src/fs-helper.js', () => ({
  directoryExistsSync: vi.fn(() => true)
}));

vi.mock('@actions/core', () => ({
  info: vi.fn(),
  setOutput: vi.fn(),
  warning: vi.fn(),
  exportVariable: vi.fn()
}));

describe('metanorma-provider', () => {
  const createSettings = (
    overrides: Partial<IMetanormaSettings> = {}
  ): IMetanormaSettings => ({
    sourcePath: 'docs',
    outputDir: '_site',
    configFile: 'metanorma.yml',
    agreeToTerms: true,
    installFonts: true,
    continueWithoutFonts: true,
    strict: false,
    progress: true,
    useBundler: false,
    timestamps: false,
    workspacePath: '/workspace',
    ...overrides
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('resolveSitePath', () => {
    it('resolves output-dir relative to source-path', () => {
      expect(resolveSitePath(createSettings())).toBe('/workspace/docs/_site');
      expect(
        resolveSitePath(createSettings({ outputDir: 'custom-site' }))
      ).toBe('/workspace/docs/custom-site');
    });

    it('resolves default source-path to the workspace root', () => {
      expect(
        resolveSitePath(createSettings({ sourcePath: '.', outputDir: '_site' }))
      ).toBe('/workspace/_site');
    });
  });

  describe('resolveConfigPath', () => {
    it('resolves config-file relative to source-path', () => {
      expect(resolveConfigPath(createSettings())).toBe(
        '/workspace/docs/metanorma.yml'
      );
      expect(resolveConfigPath(createSettings({ sourcePath: '.' }))).toBe(
        '/workspace/metanorma.yml'
      );
    });
  });

  describe('getSource', () => {
    it('sets site-path to the generated site directory', async () => {
      const settings = createSettings({
        sourcePath: 'cc',
        outputDir: 'custom-site'
      });

      await getSource(settings);

      expect(execute).toHaveBeenCalledTimes(1);
      expect(setOutput).toHaveBeenCalledWith(
        'site-path',
        '/workspace/cc/custom-site'
      );
      expect(setOutput).toHaveBeenCalledWith(
        'config-used',
        '/workspace/cc/metanorma.yml'
      );
      expect(setOutput).toHaveBeenCalledWith('metanorma-version', '1.19.6');
      expect(info).toHaveBeenCalled();
    });

    it('sets site-path and config-used for default inputs', async () => {
      const settings = createSettings({ sourcePath: '.', outputDir: '_site' });

      await getSource(settings);

      expect(setOutput).toHaveBeenCalledWith('site-path', '/workspace/_site');
      expect(setOutput).toHaveBeenCalledWith(
        'config-used',
        '/workspace/metanorma.yml'
      );
    });
  });
});
