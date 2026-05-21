import { DataLensChat } from '../../datalens-react/src';
import '../../datalens-react/src/styles/globals.css';

function App() {
  return (
    <DataLensChat
      apiUrl="http://localhost:3001/api/datalens"
      defaultTheme="violet"
      defaultMode="light"
      title="Retail Analytics"
      subtitle="Ask questions about your sales, inventory, and customers"
      suggestions={[
        'Show me total revenue',
        'Sales by region',
        'Top 5 products',
        'Customer overview',
        'Monthly trends',
      ]}
      onError={(err) => console.error('DataLens error:', err)}
    />
  );
}

export default App;
