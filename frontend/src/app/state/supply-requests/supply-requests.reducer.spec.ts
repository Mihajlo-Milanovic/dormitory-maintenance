import { testSupplyRequestInList as request } from '../../../testing/reports';
import { SupplyRequestsActions } from './supply-requests.actions';
import {
  initialSupplyRequestsState as start,
  supplyRequestsReducer as reduce,
} from './supply-requests.reducer';

const error = { key: 'errors.OFFLINE', params: {} };
const query = { page: 1, pageSize: 25 };

test('the earlier list stays while loading, but not after an error', () => {
  const list = { items: [request], total: 1 };
  const loaded = reduce(start, SupplyRequestsActions.listLoaded({ list }));
  const again = reduce(loaded, SupplyRequestsActions.loadList({ query }));
  expect(again).toMatchObject({ list, query, listLoading: true });

  const failed = reduce(again, SupplyRequestsActions.loadListFailed({ error }));
  expect(failed).toMatchObject({ list: null, listLoading: false, listError: error });
});

test('only one change is saved at a time', () => {
  const changing = reduce(start, SupplyRequestsActions.deliver({ id: '50' }));
  expect(changing.changing).toBe(true);

  expect(reduce(changing, SupplyRequestsActions.changed({ request }))).toEqual(start);
  const failed = SupplyRequestsActions.changeFailed({ error, outdated: false });
  expect(reduce(changing, failed)).toEqual(start);
});
