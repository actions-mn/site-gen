import { describe, it, expect } from 'vitest';
import { MetanormaCommandManager } from '../src/metanorma-command-manager.js';
import { Version } from '../src/version-helper.js';
import type { IMetanormaSettings } from '../src/metanorma-settings.js';

describe('MetanormaCommandManager', () => {
  const createSettings = (
    overrides: Partial<IMetanormaSettings> = {}
  ): IMetanormaSettings => ({
    sourcePath: '/workspace/repo',
    outputDir: '_site',
    configFile: 'metanorma.yml',
    agreeToTerms: false,
    installFonts: true,
    continueWithoutFonts: false,
    strict: false,
    progress: true,
    useBundler: false,
    timestamps: false,
    workspacePath: '/workspace',
    ...overrides
  });

  describe('getCommand', () => {
    it('should not append .exe under bundler on windows', async () => {
      const descriptor = Object.getOwnPropertyDescriptor(process, 'platform');
      Object.defineProperty(process, 'platform', { value: 'win32' });
      try {
        const version = new Version(1, 10, 0);

        const bundled = await new MetanormaCommandManager(
          createSettings({ useBundler: true })
        ).getSiteGenerateCommand(version, '_site', 'metanorma.yml');
        expect(bundled[0]).toBe('metanorma');

        const standalone = await new MetanormaCommandManager(
          createSettings({ useBundler: false })
        ).getSiteGenerateCommand(version, '_site', 'metanorma.yml');
        expect(standalone[0]).toBe('metanorma.exe');
      } finally {
        Object.defineProperty(process, 'platform', {
          value: descriptor?.value
        });
      }
    });
  });

  describe('getSiteGenerateCommand', () => {
    it('should build command with modern version flags', async () => {
      const manager = new MetanormaCommandManager(
        createSettings({ installFonts: true })
      );
      const version = new Version(1, 10, 0);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      expect(cmd).toContain('--install-fonts');
      expect(cmd).toContain('site');
      expect(cmd).toContain('generate');
      expect(cmd).toContain('-o');
      expect(cmd).toContain('_site');
      expect(cmd).toContain('-c');
      expect(cmd).toContain('metanorma.yml');
    });

    it('should build command with legacy version flags', async () => {
      const manager = new MetanormaCommandManager(
        createSettings({ installFonts: true })
      );
      const version = new Version(1, 9, 0);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      expect(cmd).toContain('--no-no-install-fonts');
    });

    it('should add --strict when enabled', async () => {
      const manager = new MetanormaCommandManager(
        createSettings({ strict: true })
      );
      const version = new Version(1, 10, 0);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      expect(cmd).toContain('--strict');
    });

    it('should add --no-progress when progress disabled', async () => {
      const manager = new MetanormaCommandManager(
        createSettings({ progress: false })
      );
      const version = new Version(1, 10, 0);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      expect(cmd).toContain('--no-progress');
    });

    it('should add --agree-to-terms when enabled', async () => {
      const manager = new MetanormaCommandManager(
        createSettings({ agreeToTerms: true })
      );
      const version = new Version(1, 10, 0);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      expect(cmd).toContain('--agree-to-terms');
    });

    it('should add --no-install-fonts when installFonts disabled', async () => {
      const manager = new MetanormaCommandManager(
        createSettings({ installFonts: false })
      );
      const version = new Version(1, 10, 0);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      expect(cmd).toContain('--no-install-fonts');
    });

    it('should add --continue-without-fonts when enabled', async () => {
      const manager = new MetanormaCommandManager(
        createSettings({ continueWithoutFonts: true })
      );
      const version = new Version(1, 10, 0);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      expect(cmd).toContain('--continue-without-fonts');
    });

    it('should add --no-continue-without-fonts when disabled', async () => {
      const manager = new MetanormaCommandManager(
        createSettings({ continueWithoutFonts: false })
      );
      const version = new Version(1, 10, 0);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      expect(cmd).toContain('--no-continue-without-fonts');
    });

    it('should add --changed-since for supported versions', async () => {
      const manager = new MetanormaCommandManager(
        createSettings({ changedSince: 'abc1234' })
      );
      const version = new Version(1, 19, 6);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      const index = cmd.indexOf('--changed-since');
      expect(index).toBeGreaterThan(-1);
      expect(cmd[index + 1]).toBe('abc1234');
    });

    it('should omit --changed-since for older versions', async () => {
      const manager = new MetanormaCommandManager(
        createSettings({ changedSince: 'abc1234' })
      );
      const version = new Version(1, 19, 5);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      expect(cmd).not.toContain('--changed-since');
      expect(cmd).not.toContain('abc1234');
    });

    it('should omit --changed-since when not set', async () => {
      const manager = new MetanormaCommandManager(createSettings());
      const version = new Version(1, 19, 6);

      const cmd = await manager.getSiteGenerateCommand(
        version,
        '_site',
        'metanorma.yml'
      );

      expect(cmd).not.toContain('--changed-since');
    });
  });
});
