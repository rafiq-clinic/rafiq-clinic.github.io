// v36: المحاسبة (قيد مزدوج) وقواعد الدول
(function () {
  const S = window.RafiqStore, I = S._int;
  const E = (m) => new Error(m);
  const ok = (r) => { if (r.error) throw r.error; return r.data; };
  const rpc = async (fn, args) => { const c = await I.client(); return ok(await c.rpc(fn, args)); };

  const Supa = {
    accBootstrap: (org) => rpc('acc_bootstrap', { p_org: org }),
    accSettingsSave: (org, p) => rpc('acc_settings_save', { p_org: org, p }),
    accAccountSave: (org, id, p) => rpc('acc_account_save', { p_org: org, p_id: id || null, p }),
    accInvoiceSave: (org, id, patient, plan, lines, note, incl) => rpc('acc_invoice_save', { p_org: org, p_id: id || null, p_patient: patient, p_plan: plan || null, p_lines: lines, p_note: note || null, p_incl: typeof incl === 'boolean' ? incl : null }),
    accInvoiceGet: (id) => rpc('acc_invoice_get', { p_id: id }),
    accInvoiceIssue: (id) => rpc('acc_invoice_issue', { p_id: id }),
    accInvoiceVoid: (id, reason) => rpc('acc_invoice_void', { p_id: id, p_reason: reason || null }),
    accInvoiceCredit: (id, reason) => rpc('acc_invoice_credit', { p_id: id, p_reason: reason || '' }),
    accSellerSave: (org, p) => rpc('acc_seller_save', { p_org: org, p }),
    accInvoices: async (org, patient, status) => (await rpc('acc_invoices_list', { p_org: org, p_patient: patient || null, p_status: status || null, p_limit: 300 })) || [],
    accExpenseSave: (org, id, p) => rpc('acc_expense_save', { p_org: org, p_id: id || null, p }),
    accExpenseDelete: (id) => rpc('acc_expense_delete', { p_id: id }),
    accExpenses: async (org, from, to) => (await rpc('acc_expenses_list', { p_org: org, p_from: from, p_to: to })) || [],
    accManualEntry: (org, date, memo, lines) => rpc('acc_manual_entry', { p_org: org, p_date: date, p_memo: memo || null, p_lines: lines }),
    accEntryReverse: (id) => rpc('acc_entry_reverse', { p_entry: id }),
    accJournal: async (org, from, to, source) => (await rpc('acc_journal', { p_org: org, p_from: from, p_to: to, p_source: source || null })) || [],
    accTrialBalance: async (org, from, to) => (await rpc('acc_trial_balance', { p_org: org, p_from: from, p_to: to })) || [],
    accProfitLoss: (org, from, to) => rpc('acc_profit_loss', { p_org: org, p_from: from, p_to: to }),
    accBalanceSheet: (org, asOf) => rpc('acc_balance_sheet', { p_org: org, p_as_of: asOf }),
    accTaxReturn: (org, from, to) => rpc('acc_tax_return', { p_org: org, p_from: from, p_to: to }),
    accLedger: (org, account, from, to) => rpc('acc_ledger', { p_org: org, p_account: account, p_from: from, p_to: to }),
    accReceivables: async (org) => (await rpc('acc_receivables', { p_org: org })) || [],
    accRuleSave: (id, p, org) => rpc('acc_rule_save', { p_id: id || null, p, p_org: org || null }),
    accRuleDelete: (id) => rpc('acc_rule_delete', { p_id: id }),
    accCountryGet: (code) => rpc('acc_country_get', { p_code: code }),
    accCountrySave: (p) => rpc('acc_country_save', { p }),
    async accCountries() { const c = await I.client(); return ok(await c.from('acc_countries').select('*').order('code')) || []; },
    accFxSave: (company, cur, rate) => rpc('acc_fx_save', { p_company: company, p_currency: cur, p_rate: rate }),
    accCompanyReport: (company, from, to, base) => rpc('acc_company_report', { p_company: company, p_from: from, p_to: to, p_base: base || 'SAR' }),
    patientSetNationality: (pid, nat, verified, nid) => rpc('patient_set_nationality', { p_patient: pid, p_nationality: nat || null, p_verified: !!verified, p_national_id: nid == null ? null : String(nid) }),
    async patientAdd(d) {
      const o = await window.RafiqStore.myOrg();
      if (!o || !o.id) throw E('pm_fail');
      const c = await I.client();
      const phone = String(d.phone || '').replace(/\s/g, '');
      const { data: dup } = await c.from('patients').select('id').eq('org_id', o.id).eq('phone', phone).limit(1);
      if (dup && dup.length) throw E('pm_dup');
      const { data, error } = await c.from('patients').insert({ org_id: o.id, full_name: d.full_name, phone, sex: d.sex || null, birth_year: d.birth_year || null }).select('id,full_name,phone,file_no').single();
      if (error) { if (/limit|plan|حد/i.test(error.message || '')) throw E('pm_limit'); console.warn('patientAdd', error.message); throw E('pm_fail'); }
      return data;
    },
    async aiSearch(query) {
      const o = await window.RafiqStore.myOrg();
      if (!o || !o.id) throw E('ai_fail');
      const c = await I.client();
      const { data, error } = await c.functions.invoke('ai-search', { body: { org_id: o.id, query } });
      if (error) { let k = 'ai_fail'; try { const j = await error.context.json(); if (j.error === 'ai_not_configured') k = 'ai_off'; if (j.error === 'ai_limit') k = 'ai_limit'; } catch (e) { } throw E(k); }
      if (!data || data.error) throw E(data && data.error === 'ai_not_configured' ? 'ai_off' : data && data.error === 'ai_limit' ? 'ai_limit' : 'ai_fail');
      return data;
    },
    // v47: كاتب الجلسة — يرسل نص الحوار فقط (بلا صوت) ليُرتَّب في حقول ملاحظة الزيارة
    async aiScribe(transcript, specialty) {
      const c = await I.client();
      const { data, error } = await c.functions.invoke('ai-scribe', { body: { transcript, specialty: specialty || '', lang: (window.RAFIQ_I18N || {}).lang === 'en' ? 'en' : 'ar' } });
      if (error) { let k = 'ai_fail'; try { const j = await error.context.json(); if (j.error === 'ai_not_configured') k = 'ai_off'; if (j.error === 'ai_limit') k = 'ai_limit'; } catch (e) { } throw E(k); }
      if (!data || data.error || !data.note) throw E(data && data.error === 'ai_limit' ? 'ai_limit' : 'ai_fail');
      return data.note;
    },
    zatcaStatus: (org) => rpc('zatca_status', { p_org: org }),
    zatcaDisable: (org) => rpc('zatca_disable', { p_org: org }),
    async zatcaCall(body) {
      const c = await I.client();
      const { data, error } = await c.functions.invoke('zatca', { body });
      if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; if (j.checks) m += ' — ' + j.checks.filter(x => (x.errors || []).length).map(x => x.kind + ': ' + x.errors[0]).join(' | '); } catch (e) { } throw E(m); }
      if (data && data.error) { let m = data.error; if (data.checks) m += ' — ' + data.checks.filter(x => (x.errors || []).length).map(x => x.kind + ': ' + x.errors[0]).join(' | '); throw E(m); }
      return data;
    },
    zatcaOnboard(org, env, otp) { return this.zatcaCall({ action: 'onboard', org_id: org, env, otp: otp || '' }); },
    zatcaProcess(org) { return this.zatcaCall({ action: 'process', org_id: org }); },
    accImportOpening: (org, asOf, lines, plug, lock, file) => rpc('acc_import_opening', { p_org: org, p_as_of: asOf, p_lines: lines, p_plug: !!plug, p_lock: !!lock, p_file: file || null }),
    accImportReceivables: (org, asOf, rows, create, file) => rpc('acc_import_receivables', { p_org: org, p_as_of: asOf, p_rows: rows, p_create: !!create, p_file: file || null }),
    accImportHistory: (org, rows, file) => rpc('acc_import_history', { p_org: org, p_rows: rows, p_file: file || null }),
    accHistoryClear: (org, month) => rpc('acc_history_clear', { p_org: org, p_month: month || null }),
    accYearly: async (org) => (await rpc('acc_yearly', { p_org: org })) || [],
    accImportsList: (org) => rpc('acc_imports_list', { p_org: org })
  };

  // الوضع التجريبي: معاينة الشاشات فقط، والحفظ يتطلب حساباً فعلياً
  const DEMO_RULES = [
    { id: 'r1', code: 'VAT_STD', name_ar: 'ضريبة القيمة المضافة 15%', name_en: 'VAT 15%', domain: 'sales', party: 'customer', grp: 'VAT', treatment: 'standard', rate: 15, priority: 10, account_key: 'tax_output', effective_from: '2000-01-01', active: true },
    { id: 'r2', code: 'VAT_CITIZEN_HEALTH', name_ar: 'خدمات صحية لمواطن (تتحملها الدولة)', name_en: 'Healthcare for citizen (borne by state)', domain: 'sales', party: 'customer', grp: 'VAT', treatment: 'borne_by_state', rate: 15, cond_citizen: true, cond_id_verified: true, cond_kinds: ['service'], priority: 50, account_key: 'tax_output', effective_from: '2000-01-01', active: true },
    { id: 'r3', code: 'VAT_MED_ZERO', name_ar: 'أدوية ومعدات طبية مؤهلة (صفر)', name_en: 'Qualifying medicines (0%)', domain: 'sales', party: 'customer', grp: 'VAT', treatment: 'zero', rate: 0, cond_kinds: ['medicine', 'equipment'], priority: 60, account_key: 'tax_output', effective_from: '2000-01-01', active: true },
    { id: 'r4', code: 'VAT_INPUT', name_ar: 'ضريبة مدخلات 15%', name_en: 'Input VAT 15%', domain: 'purchase', party: 'vendor', grp: 'VAT', treatment: 'standard', rate: 15, priority: 10, account_key: 'tax_input', effective_from: '2000-01-01', active: true }
  ];
  const DEMO_ACC = [['1100', 'الصندوق (نقد)', 'Cash on hand', 'asset', 'cash'], ['1110', 'البنك', 'Bank', 'asset', 'bank'], ['1200', 'ذمم المرضى', 'Patient receivables', 'asset', 'receivable'],
    ['2200', 'ضريبة المخرجات', 'Output tax', 'liability', 'tax_output'], ['4100', 'إيراد الخدمات العلاجية', 'Treatment services revenue', 'revenue', 'revenue_service'],
    ['5200', 'الإيجار', 'Rent', 'expense', 'expense_rent'], ['5300', 'مواد ومستهلكات طبية', 'Medical supplies', 'expense', 'expense_materials'], ['5400', 'معامل الأسنان', 'Dental lab', 'expense', 'expense_lab']]
    .map(([code, name_ar, name_en, type, key]) => ({ id: 'a' + code, code, name_ar, name_en, type, key, active: true }));
  const demoOnly = () => { throw E('acc_demo'); };
  const Demo = {
    async accBootstrap() { return { country_code: 'SA', currency: 'SAR', country: { code: 'SA', name_ar: 'السعودية', name_en: 'Saudi Arabia', currency: 'SAR', tax_label_ar: 'ضريبة القيمة المضافة', tax_label_en: 'VAT', tax_id_label_ar: 'الرقم الضريبي', tax_id_label_en: 'VAT number', citizen_label_ar: 'سعودي', citizen_label_en: 'Saudi' },
      settings: { tax_registered: false, revenue_basis: 'cash', prices_include_tax: false, invoice_prefix: 'INV' }, accounts: DEMO_ACC, rules: DEMO_RULES, errors: 0, demo: true }; },
    async accInvoices() { return []; }, async accExpenses() { return []; }, async accJournal() { return []; }, async accTrialBalance() { return []; }, async accReceivables() { return []; },
    async accProfitLoss() { return { revenue: 0, expenses: 0, profit: 0, currency: 'SAR', accounts: [], months: [] }; },
    async accBalanceSheet(o, d) { return { as_of: d, currency: 'SAR', retained_earnings: 0, accounts: [] }; },
    async accTaxReturn() { return { output_tax: 0, input_tax: 0, net_payable: 0, currency: 'SAR', lines: [], zero_exempt: [], state_borne: 0 }; },
    async accLedger() { return { opening: 0, rows: [] }; },
    async accCountries() { return [{ code: 'SA', name_ar: 'السعودية', name_en: 'Saudi Arabia', currency: 'SAR', active: true }]; },
    async accCountryGet() { return { country: (await this.accBootstrap()).country, rules: DEMO_RULES, chart: [] }; },
    async accCompanyReport(c, f, t, base) { return { base: base || 'SAR', branches: [], accounts: [], fx: {} }; },
    accSettingsSave: demoOnly, accAccountSave: demoOnly, accInvoiceSave: demoOnly, accInvoiceGet: demoOnly, accInvoiceIssue: demoOnly, accInvoiceVoid: demoOnly, accInvoiceCredit: demoOnly, accSellerSave: demoOnly,
    accExpenseSave: demoOnly, accExpenseDelete: demoOnly, accManualEntry: demoOnly, accEntryReverse: demoOnly, accRuleSave: demoOnly, accRuleDelete: demoOnly,
    accCountrySave: demoOnly, accFxSave: demoOnly, patientSetNationality: demoOnly, zatcaDisable: demoOnly, zatcaOnboard: demoOnly, zatcaProcess: demoOnly, patientAdd: demoOnly,
    async zatcaStatus() { return { mode: 'off', egs: null, counts: {}, recent: [] }; },
    async aiSearch(query) { return { filters: {}, summary: '', rows: await window.RafiqStore.listPatients(query) }; },
    async aiScribe(transcript) { return { findings: String(transcript || '').slice(0, 600) }; },
    accImportOpening: demoOnly, accImportReceivables: demoOnly, accImportHistory: demoOnly, accHistoryClear: demoOnly,
    async accYearly() { return []; }, async accImportsList() { return { imports: [], history: [] }; }
  };
  Object.assign(S, I.isDemo ? Demo : Supa);
})();
