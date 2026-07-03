import { useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { enqueueSnackbar, clearSnackbarQueue } from '../redux/uiSlice';

export function useSnackbar() {
  const dispatch = useDispatch();

  const show = useCallback(
    (message: string, severity: 'success' | 'error' | 'warning' | 'info' = 'success') => {
      dispatch(enqueueSnackbar({ message, severity }));
    },
    [dispatch],
  );

  const hide = useCallback(() => {
    dispatch(clearSnackbarQueue());
  }, [dispatch]);

  return { show, hide };
}
