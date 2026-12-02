import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Screen from '../../components/Screen';
import ComingSoon from '../../components/ComingSoon';
import Button from '../../components/Button';

// Opened by the raised + button (as a modal over the tabs)
export default function AddDocument() {
  const { t } = useTranslation();
  return (
    <Screen scroll={false}>
      <ComingSoon title={t('soon.addTitle')} body={t('soon.addBody')}>
        <Button title={t('soon.close')} variant="secondary" onPress={() => router.back()} style={{ alignSelf: 'stretch', marginTop: 16 }} />
      </ComingSoon>
    </Screen>
  );
}