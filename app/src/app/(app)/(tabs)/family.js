import { useTranslation } from 'react-i18next';
import Screen from '../../../components/Screen';
import ComingSoon from '../../../components/ComingSoon';

export default function Family() {
  const { t } = useTranslation();
  return (
    <Screen scroll={false} edges={['top']}>
      <ComingSoon title={t('soon.familyTitle')} body={t('soon.familyBody')} />
    </Screen>
  );
}