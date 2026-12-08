import type { TableProps } from 'antd';
import { Table } from 'antd';

/** 表格横向滚动只发生在局部容器内，并保留固定列不透明背景。 */
export default function ResponsiveTable<RecordType extends object>({
  className,
  scroll,
  ...props
}: TableProps<RecordType>) {
  return (
    <div className="ui-responsive-table">
      <Table<RecordType>
        {...props}
        className={['fixed-columns-table', className].filter(Boolean).join(' ')}
        scroll={{ x: 'max-content', ...scroll }}
      />
    </div>
  );
}
