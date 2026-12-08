import { useState } from 'react';
import { Card, Button, Input, Tag, Modal, Form, Select, message } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import PageContainer from '@/components/PageContainer/PageContainer';
import { useUsers, useCreateUser, useUpdateUser, useDeleteUser, useAllRoles } from '@/api/system';
import { useAuthStore } from '@/store/useAuthStore';
import { ActionButtons, FilterBar, QueryState, ResponsiveTable } from '@/components/ui';
import { PERMISSIONS } from '@/config/permissions';
import type { Role, User } from '@/types/system';

export default function SystemUser() {
  const { t } = useTranslation();
  const { hasPermission } = useAuthStore();
  const canCreate = hasPermission(PERMISSIONS.systemUserManage);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form] = Form.useForm();
  const [queryParams, setQueryParams] = useState({ page: 1, size: 10 });
  const [searchKeyword, setSearchKeyword] = useState('');

  const userQuery = useUsers(queryParams);
  const { data: userData, isLoading } = userQuery;
  const { data: allRoles } = useAllRoles();
  const createUserMutation = useCreateUser();
  const updateUserMutation = useUpdateUser();
  const deleteUserMutation = useDeleteUser();

  const handleAdd = () => {
    setEditingUser(null);
    form.resetFields();
    form.setFieldsValue({ status: 'active' });
    setIsModalVisible(true);
  };

  const handleEdit = (record: User) => {
    setEditingUser(record);
    form.setFieldsValue({
      ...record,
      roleIds: record.roles?.map((role) => role.id) ?? [],
    });
    setIsModalVisible(true);
  };

  const handleDelete = (id: string) => {
    deleteUserMutation.mutate(id, {
      onSuccess: () => {
        message.success(t('common.deleteSuccess'));
      },
    });
  };

  const handleOk = () => {
    form.validateFields().then((values) => {
      if (editingUser) {
        updateUserMutation.mutate(
          { id: editingUser.id, data: values },
          {
            onSuccess: () => {
              message.success(t('system.user.editSuccess'));
              setIsModalVisible(false);
            },
          },
        );
      } else {
        createUserMutation.mutate(values, {
          onSuccess: () => {
            message.success(t('system.user.addSuccess'));
            setIsModalVisible(false);
          },
        });
      }
    });
  };

  const handleSearch = () => {
    setQueryParams((prev) => ({ ...prev, page: 1, keyword: searchKeyword }));
  };

  const columns = [
    { title: t('system.user.username'), dataIndex: 'username', key: 'username', ellipsis: true },
    { title: t('system.user.nickname'), dataIndex: 'realName', key: 'realName', ellipsis: true },
    {
      title: t('system.user.role'),
      dataIndex: 'roles',
      key: 'roles',
      render: (roles: Role[]) =>
        roles?.map((r) => (
          <Tag color="blue" key={r.id}>
            {r.name}
          </Tag>
        )) ?? '-',
    },
    { title: t('system.user.email'), dataIndex: 'email', key: 'email', ellipsis: true },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : 'red'}>
          {status === 'active' ? t('system.user.statusNormal') : t('system.user.statusDisabled')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'action',
      render: (_: unknown, record: User) => (
        <ActionButtons
          items={[
            {
              key: 'edit',
              label: t('common.edit'),
              icon: <EditOutlined />,
              onClick: () => handleEdit(record),
              permission: PERMISSIONS.systemUserManage,
            },
            {
              key: 'delete',
              label: t('common.delete'),
              icon: <DeleteOutlined />,
              onClick: () => handleDelete(record.id),
              permission: PERMISSIONS.systemUserManage,
              danger: true,
              confirmTitle: t('common.deleteConfirm'),
              confirmDescription: t('common.confirmDeleteContent'),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <PageContainer title={t('system.user.title')}>
      <Card variant="borderless" className="shadow-sm">
        <FilterBar
          className="mb-4"
          actions={canCreate ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              {t('system.user.addUser')}
            </Button>
          ) : undefined}
        >
            <Input
              placeholder={t('common.search') + '...'}
              prefix={<SearchOutlined />}
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              onPressEnter={handleSearch}
            />
            <Button onClick={handleSearch}>{t('common.search')}</Button>
        </FilterBar>
        <QueryState
          status={isLoading ? 'loading' : userQuery.isError ? 'error' : (userData?.records?.length ?? 0) ? 'ready' : 'empty'}
          title={t('system.user.emptyTitle')}
          description={userQuery.isError ? t('system.user.loadFailed') : t('system.user.emptyDescription')}
          error={userQuery.error}
          onRetry={() => void userQuery.refetch()}
        >
        <ResponsiveTable
          columns={columns}
          dataSource={userData?.records ?? []}
          rowKey="id"
          loading={isLoading}
          pagination={{
            current: queryParams.page,
            pageSize: queryParams.size,
            total: userData?.total ?? 0,
            onChange: (page, size) => setQueryParams({ page, size }),
            showSizeChanger: true,
            showTotal: (total) => t('common.total', { total }),
          }}
        />
        </QueryState>
      </Card>

      <Modal
        title={editingUser ? t('system.user.editUser') : t('system.user.addUser')}
        open={isModalVisible}
        onOk={handleOk}
        onCancel={() => setIsModalVisible(false)}
        confirmLoading={createUserMutation.isPending || updateUserMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="username" label={t('system.user.username')} rules={[{ required: true }]}>
            <Input disabled={!!editingUser} />
          </Form.Item>
          {!editingUser && (
            <Form.Item name="password" label={t('system.user.initialPassword')} rules={[{ required: true }]}>
              <Input.Password />
            </Form.Item>
          )}
          <Form.Item name="realName" label={t('system.user.nickname')} rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label={t('system.user.email')}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label={t('system.user.phone')}>
            <Input />
          </Form.Item>
          <Form.Item name="roleIds" label={t('system.user.role')}>
            <Select
              mode="multiple"
              allowClear
              placeholder={t('system.user.selectRole')}
              options={allRoles?.map((role) => ({ label: role.name, value: role.id })) ?? []}
            />
          </Form.Item>
          <Form.Item name="status" label={t('system.user.enabled')}>
            <Select>
              <Select.Option value="active">{t('system.user.statusNormal')}</Select.Option>
              <Select.Option value="inactive">{t('system.user.statusDisabled')}</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </PageContainer>
  );
}
