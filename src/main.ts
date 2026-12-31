import { setFailed } from '@actions/core';
import { getInputs } from './input-helper.js';
import { getSource } from './metanorma-provider.js';

async function run(): Promise<void> {
  try {
    // Get inputs
    const settings = await getInputs();

    // Execute metanorma (also sets the action outputs)
    await getSource(settings);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setFailed(`Metanorma site generation failed: ${message}`);
  }
}

// Run the main function
run();
