# Public shared training scenario

Enable shared storage on the main Netlify hostname only when VITE_PUBLIC_SHARED_SCENARIO is true in the build and function environment. Use the main project's own database. Accept individual simulated actions on the public endpoint. Reject whole-scenario replacement. Keep import and reset available on the separate test project. Use synthetic data only.
