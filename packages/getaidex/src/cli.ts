#!/usr/bin/env node
import { runCli } from './cli/runCli.js';
import { createNodeIO } from './cli/io.js';

await runCli(process.argv.slice(2), createNodeIO());
