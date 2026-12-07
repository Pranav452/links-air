import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // Live mode's SQL Server driver (and its tedious dependency) runs as a plain Node package, not bundled.
  serverExternalPackages: ['mssql'],
};

export default config;
