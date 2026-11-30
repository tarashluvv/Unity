'use client';

import { useState, useEffect, useCallback } from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table } from '@/components/ui/table';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ArrowLeft, Plus, Trash2, Shield } from 'lucide-react';
import { toast } from 'sonner';

interface CityHRManagersPageProps {
  cityId: number;
}

interface City {
  id: number;
  name: string;
}

interface HRManager {
  id: number;
  user_id: number;
  manager_name: string;
  telegram_id: number;
  assigned_by_name?: string;
  assigned_at: string;
}

interface User {
  id: number;
  name: string;
  telegram_id: number;
  role: string;
}

export default function CityHRManagersPage({ cityId }: CityHRManagersPageProps) {
  const { navigate } = useNavigation();
  const [city, setCity] = useState<City | null>(null);
  const [managers, setManagers] = useState<HRManager[]>([]);
  const [availableHRManagers, setAvailableHRManagers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [cityRes, managersRes, usersRes] = await Promise.all([
        fetch(`/api/cities/${cityId}`),
        fetch(`/api/cities/${cityId}/hr-managers`),
        fetch('/api/users?role=hr_manager'),
      ]);

      if (cityRes.ok) {
        const data = await cityRes.json();
        setCity(data.city);
      }

      if (managersRes.ok) {
        const data = await managersRes.json();
        setManagers(data.managers || []);
      }

      if (usersRes.ok) {
        const data = await usersRes.json();
        setAvailableHRManagers(data.users || []);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Failed to load HR managers');
    } finally {
      setLoading(false);
    }
  }, [cityId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssign = async () => {
    if (!selectedUserId) {
      toast.error('Please select an HR manager');
      return;
    }

    try {
      const res = await fetch(`/api/cities/${cityId}/hr-managers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: parseInt(selectedUserId) }),
      });

      if (res.ok) {
        toast.success('HR manager assigned successfully');
        setShowAssignModal(false);
        setSelectedUserId('');
        loadData();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to assign HR manager');
      }
    } catch (error) {
      console.error('Error assigning HR manager:', error);
      toast.error('Failed to assign HR manager');
    }
  };

  const handleRemove = async (userId: number) => {
    if (!confirm('Are you sure you want to remove this HR manager from this city?')) {
      return;
    }

    try {
      const res = await fetch(`/api/cities/${cityId}/hr-managers?user_id=${userId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        toast.success('HR manager removed');
        loadData();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to remove HR manager');
      }
    } catch (error) {
      console.error('Error removing HR manager:', error);
      toast.error('Failed to remove HR manager');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <Button variant="outline" onClick={() => navigate({ page: 'home' })}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Button>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Shield className="w-8 h-8 text-blue-600" />
                <div>
                  <CardTitle className="text-2xl">HR Managers</CardTitle>
                  <p className="text-sm text-gray-600 mt-1">{city?.name || 'City'}</p>
                </div>
              </div>
              <Button onClick={() => setShowAssignModal(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Assign HR Manager
              </Button>
            </div>
          </CardHeader>

          <CardContent>
            {managers.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No HR managers assigned to this city yet
              </div>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Telegram ID</th>
                    <th>Assigned By</th>
                    <th>Assigned At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {managers.map((manager) => (
                    <tr key={manager.id}>
                      <td className="font-medium">{manager.manager_name}</td>
                      <td>{manager.telegram_id}</td>
                      <td>{manager.assigned_by_name || '-'}</td>
                      <td>{manager.assigned_at || '-'}</td>
                      <td>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleRemove(manager.user_id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {showAssignModal && (
        <Dialog open onOpenChange={() => setShowAssignModal(false)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Assign HR Manager</DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <Label htmlFor="user_id">Select HR Manager</Label>
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select an HR Manager" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableHRManagers
                      .filter((user) => !managers.some((m) => m.user_id === user.id))
                      .map((user) => (
                        <SelectItem key={user.id} value={user.id.toString()}>
                          {user.name} (ID: {user.telegram_id})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setShowAssignModal(false)}>
                  Cancel
                </Button>
                <Button onClick={handleAssign}>Assign</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
