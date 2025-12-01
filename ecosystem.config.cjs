module.exports = {
  apps: [
    {
      name: "cleo-websockets",
      interpreter: "/root/.bun/bin/bun",
      script: "index.ts",
      cwd: "/opt/cleo-websockets/current",
      exec_mode: "fork",
      instances: 1,
      env: { NODE_ENV: "production" },
    },
  ],
};
