/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AuthProvider } from './components/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GarageStage } from './components/GarageStage';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <GarageStage />
      </AuthProvider>
    </ErrorBoundary>
  );
}
