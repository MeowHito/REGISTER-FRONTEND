import React, { useEffect, useState } from 'react';
import { Dropdown } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import Cookies from "js-cookie";

const rawFlags = import.meta.glob('/src/assets/images/flag/*.png', { eager: true, import: 'default' });

const flags = Object.entries(rawFlags).reduce((acc, [path, module]) => {
  const filename = path.split('/').pop();
  const key = filename.split('.')[0];
  acc[key] = module;
  return acc;
}, {});

const languages = [
  { code: 'en', label: 'English', flagKey: 'us' },
  { code: 'th', label: 'ไทย', flagKey: 'th' },
];

const LanguageSelector = ({ className, variant }) => {
  const { i18n } = useTranslation();

  const [currentLanguage, setCurrentLanguage] = useState(() => {
    const lang = Cookies.get('language')?.toLowerCase();
    return lang || 'th';
  });

  const currentLang = languages.find(lang => lang.code === currentLanguage) || languages[0];

  const getFlag = (key) => {
    const result = flags[key];
    return result || null;
  };

  const items = languages.map(lang => ({
    key: lang.code,
    label: (
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <img
          src={getFlag(lang.flagKey)}
          alt={`${lang.label} flag`}
          width={20}
          height={14}
          style={{ marginRight: 8 }}
        />
        <span>{lang.label}</span>
      </div>
    ),
  }));

  const handleClick = ({ key }) => {
    setCurrentLanguage(key);
    Cookies.set('language', key);
  };

  useEffect(() => {
    if (currentLanguage !== i18n.language) {
      i18n.changeLanguage(currentLanguage);
    }
  }, [currentLanguage, i18n]);

  // Back-office header shows a labelled pill ("🌐 TH ไทย") instead of the round flag.
  if (variant === 'pill') {
    return (
      <Dropdown menu={{ items, onClick: handleClick }} trigger={['click']} placement="bottomRight">
        <button
          type="button"
          className={`${className || ''} flex items-center gap-2 h-9 px-3 rounded-full border border-[#d2d2d7] bg-white text-[13px] font-medium text-[#1d1d1f] hover:bg-[#f5f5f7] transition-colors cursor-pointer`}
        >
          <GlobalOutlined className="text-[15px] text-[#424245]" />
          <span className="font-semibold">{currentLang.code.toUpperCase()}</span>
          <span className="text-[#6e6e73] hidden sm:inline">{currentLang.label}</span>
        </button>
      </Dropdown>
    );
  }

  // Public header: just the flag, no round frame around it.
  return (
    <Dropdown menu={{ items, onClick: handleClick }} trigger={['click']} placement="bottomRight">
      <button
        type="button"
        aria-label={`Language: ${currentLang.label}`}
        className={`${className || ''} inline-flex items-center justify-center shrink-0 h-9 px-1 bg-transparent border-0 cursor-pointer transition-transform active:scale-95 rounded focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-brand`}
      >
        <img
          src={getFlag(currentLang.flagKey)}
          alt=""
          className='block w-[27px] h-5 object-cover rounded-[3px] shadow-[0_1px_3px_rgba(15,23,42,0.25)]'
        />
      </button>
    </Dropdown>
  );
};

export default LanguageSelector;
