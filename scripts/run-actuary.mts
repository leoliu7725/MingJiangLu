#!/usr/bin/env node
/**
 * 后端精算 CLI — 不打包进前端，仅供开发/平衡调参。
 * 用法: npm run actuary
 */
import { runActuary, formatActuaryReport } from '../src/systems/Actuary.ts';

const level = Number(process.argv[2]) || 1;
const report = runActuary(level);
console.log(formatActuaryReport(report));
