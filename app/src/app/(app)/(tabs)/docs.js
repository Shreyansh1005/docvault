import { useTranslation } from 'react-i18next';
import Screen from '../../../components/Screen';
import ComingSoon from '../../../components/ComingSoon';

export default function Docs() {
  const { t } = useTranslation();
  return (
    <Screen scroll={false} edges={['top']}>
      <ComingSoon title={t('soon.docsTitle')} body={t('soon.docsBody')} />
    </Screen>
  );
}