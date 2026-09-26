import { createRuntime } from './runtime.js';

if (process.env.NODE_ENV !== 'test') {
  const runtime = createRuntime();
  console.log('amazonallinonemcp runtime initialized', {
    modules: Object.keys(runtime),
    mode: 'safe-by-default'
  });
}
