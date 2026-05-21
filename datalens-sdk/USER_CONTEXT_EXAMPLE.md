# User Context Provider - Usage Example

The DataLens SDK supports user-specific context values that can be used for parameterized queries. This is useful for multi-tenant applications or when you need to filter data based on the current user.

## Basic Usage

```tsx
import { DataLensProvider, DataLensChat } from 'datalens-sdk';

function App() {
  // Define user-specific context values
  const userContext = {
    branch_id: 123,
    user_id: 456,
    region: 'north',
  };

  return (
    <DataLensProvider context={userContext}>
      <DataLensChat />
    </DataLensProvider>
  );
}
```

## How It Works

1. **Provider Setup**: Pass a `context` object to `DataLensProvider` with key-value pairs
2. **SQL Generation**: When the AI generates SQL queries, it uses placeholders like `:branch_id`
3. **Parameter Replacement**: The SDK automatically replaces these placeholders with actual values from your context
4. **Query Execution**: The final SQL is executed with the correct user-specific values

## Example Query Flow

**User asks**: "Show me sales for my branch"

**AI generates SQL**:
```sql
SELECT SUM(amount) as total_sales 
FROM sales 
WHERE branch_id = :branch_id
```

**SDK replaces placeholders**:
```sql
SELECT SUM(amount) as total_sales 
FROM sales 
WHERE branch_id = 123
```

## Accessing Context in Components

You can access the user context in your custom components using the `useDataLens` hook:

```tsx
import { useDataLens } from 'datalens-sdk';

function MyComponent() {
  const { userContext } = useDataLens();
  
  console.log(userContext.branch_id); // 123
  console.log(userContext.user_id);   // 456
  
  return <div>Branch ID: {userContext.branch_id}</div>;
}
```

## Requirements Satisfied

- **Requirement 5.3**: AI uses parameterized placeholders for user context references
- **Requirement 6.1**: SDK replaces parameter placeholders with actual context values before execution
