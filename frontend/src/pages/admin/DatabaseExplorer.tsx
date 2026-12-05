import { useState, useEffect, useCallback } from 'react';
import { Database, Download, RefreshCw } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Spinner from '../../components/ui/Spinner';
import {
  getDatabaseTables, getDatabaseTableRows, exportDatabaseSnapshot,
  type DatabaseTableInfo, type DatabaseTableData,
} from '../../services/admin.api';
import { extractErrorMessage } from '../../services/api';

export default function DatabaseExplorer() {
  const [tables, setTables] = useState<DatabaseTableInfo[]>([]);
  const [selectedTable, setSelectedTable] = useState('products');
  const [tableData, setTableData] = useState<DatabaseTableData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTables = useCallback(async () => {
    try {
      const list = await getDatabaseTables();
      setTables(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load database tables'));
    }
  }, []);

  const loadRows = useCallback(async (tbl: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await getDatabaseTableRows(tbl);
      setTableData(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load table rows'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  useEffect(() => {
    if (selectedTable) loadRows(selectedTable);
  }, [selectedTable, loadRows]);

  const handleExportJSON = async () => {
    try {
      const snapshot = await exportDatabaseSnapshot();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `store-database-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractErrorMessage(err, 'Export failed'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Database className="w-6 h-6 text-indigo-600" />
          <div>
            <h2 className="text-xl font-bold text-gray-900">Store Database Explorer</h2>
            <p className="text-sm text-gray-500">Human-readable view & export of your store's SQLite database</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { loadTables(); loadRows(selectedTable); }}>
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
          <Button variant="primary" onClick={handleExportJSON}>
            <Download className="w-4 h-4" />
            Export Readable JSON
          </Button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>}

      <div className="flex flex-wrap gap-2">
        {tables.map((t) => (
          <button
            key={t.name}
            onClick={() => setSelectedTable(t.name)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              selectedTable === t.name
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {t.name} ({t.row_count})
          </button>
        ))}
      </div>

      <Card header={`Table: ${selectedTable}`} padding="none">
        {loading ? (
          <div className="py-12"><Spinner size="lg" /></div>
        ) : !tableData || tableData.rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-500">No records in {selectedTable}.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-xs">
              <thead className="bg-gray-50">
                <tr>
                  {tableData.columns.map((col) => (
                    <th key={col} className="px-3 py-2.5 text-left font-semibold text-gray-600 uppercase whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {tableData.rows.map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    {tableData.columns.map((col) => (
                      <td key={col} className="px-3 py-2 text-gray-700 whitespace-nowrap max-w-[260px] truncate">
                        {row[col] === null || row[col] === undefined ? '—' : String(row[col])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
