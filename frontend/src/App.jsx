import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import { AnalyticsPage } from './pages/Analytics/AnalyticsPage'
import { DashboardPage } from './pages/Dashboard/DashboardPage'
import { DataCleaningPage } from './pages/DataCleaning/DataCleaningPage'
import { DataProfilingPage } from './pages/DataProfiling/DataProfilingPage'
import { DatasetDetailPage } from './pages/Datasets/DatasetDetailPage'
import { DatasetsPage } from './pages/Datasets/DatasetsPage'
import { ProcessingHistoryPage } from './pages/ProcessingHistory/ProcessingHistoryPage'
import { SettingsPage } from './pages/Settings/SettingsPage'

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/datasets" element={<DatasetsPage />} />
              <Route path="/datasets/:id" element={<DatasetDetailPage />} />
              <Route path="/profiling" element={<DataProfilingPage />} />
              <Route path="/cleaning" element={<DataCleaningPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/history" element={<ProcessingHistoryPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  )
}
