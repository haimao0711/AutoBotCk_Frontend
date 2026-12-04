import React, { useState, useEffect, useContext, useRef, useCallback } from 'react';
import type { NextPage } from 'next';
import Head from 'next/head';
import PageWrapper from '../../layout/PageWrapper/PageWrapper';
import Page from '../../layout/Page/Page';
import useDarkMode from '../../hooks/useDarkMode';
import Profile from './profile';
import Statics from './statics';
import TableActiveLog from './tableActiveLog';
import TradingView from './tradingView';
import RunBot from './runBots';
import ModalConfirm from './ModalCofirmSession';
import ModalDelete from './ModalDelete';
import TableData from './components/TableData';
import Button from '@components/bootstrap/Button';
import useUserLogin from '@hooks/useUserLogin';
import { useSmartPolling } from '@hooks/useSmartPolling';
import { authService } from '@services/index';
import { useToasts } from 'react-toast-notifications';
import Toasts from '@components/bootstrap/Toasts';
import AuthContext from '@context/authContext';
import styled from 'styled-components';

const IS_TRADING_POLL_INTERVAL_MS = 1000;
const CONFIG_STOCK_POLL_INTERVAL_MS = 1000;
const POLL_REQUEST_TIMEOUT_MS = 8000;

const StyledActionButton = styled(Button)`
	background-color: #4caf50;
	color: white;
	padding: 10px 14px 10px 8px;
	border: none;
	border-radius: 5px;
	font-size: 16px;
	cursor: pointer;
	transition: all 0.2s ease-in-out;
	outline: none;

	&:hover {
		filter: brightness(1.2); /* Make it 20% brighter */
		box-shadow: 0 0 8px rgba(76, 175, 80, 0.4); /* Add subtle glow */
	}

	&:active {
		filter: brightness(0.9);
	}
`;
const Index: NextPage = () => {
	const { userName, email } = useUserLogin();
	const { darkModeStatus, setDarkModeStatus } = useDarkMode();
	const { addToast } = useToasts();
	const [isOpen, setIsOpen] = useState(false);
	const [isBlockBuy, setIsBlockBuy] = useState(false);
	const [isBlockSell, setIsBlockSell] = useState(false);
	const [isOpenDelete, setIsOpenDelete] = useState<boolean>(false);
	const [info, setInfo] = useState();
	const [isOpenEdit, setIsOpenEdit] = useState(false);
	const [isOptions, setIsOptions] = useState({
		isOpen: false,
		isBuy: false,
		isSell: false,
		isTrade: false,
	});
	const [userConfigs, setUserConfigs] = useState<any[]>([]);
	const [isTrading, setIsTrading] = useState(false);
	const {
		isLogin,
		setLimitNumberStocks,
		setLimitTotalMarketValue,
		setCashAvailable,
		setTotalMarketValue,
		setGainLossValue,
		setGainLossOneDayValue,
		setAccountName,
		setAccountNum,
		setTotalEquity,
	} = useContext(AuthContext);
	const lastTradingSnapshotRef = useRef<string>('');
	const lastConfigsSnapshotRef = useRef<string>('');

	const handleChangeStatusTrading = () => {
		lastTradingSnapshotRef.current = '';
		setIsTrading(!isTrading);
	};
	const handleSetIsOpen = () => {
		setIsOpen(!isOpen);
	};
	const handleStopTrade = async (type: string) => {
		const data =
			type === 'B'
				? {
					is_block_buy: !isBlockBuy,
					is_block_sell: isBlockSell,
					type: 'B',
				}
				: {
					is_block_buy: isBlockBuy,
					is_block_sell: !isBlockSell,
					type: 'S',
				};
		const response = await authService.openBlockTrading(data);
		if (response) {
			setIsBlockBuy(response?.is_block_buy);
			setIsBlockSell(response?.is_block_sell);
			addToast(
				<Toasts title='Create notifications' iconColor='success' icon='TaskAlt' isDismiss>
					{`Đổi trạng thái ${type === 'B' ? 'MUA' : 'BÁN'} thành công!`}
				</Toasts>,
				{
					autoDismiss: true,
				},
			);
		} else {
			addToast(
				<Toasts title='Create notifications' iconColor='danger' icon='Error' isDismiss>
					{`Đổi trạng thái ${type === 'B' ? 'MUA' : 'BÁN'} không thành công!`}
				</Toasts>,
				{
					autoDismiss: true,
				},
			);
		}
	};
	const handleResetBot = async () => {
		const response = await authService.resetBotTrading({});
		if (response) {
			addToast(
				<Toasts title='Create notifications' iconColor='success' icon='TaskAlt' isDismiss>
					{`Reset Bot thành công!`}
				</Toasts>,
				{
					autoDismiss: true,
				},
			);
		} else {
			addToast(
				<Toasts title='Create notifications' iconColor='danger' icon='Error' isDismiss>
					{`Reset Bot không thành công!`}
				</Toasts>,
				{
					autoDismiss: true,
				},
			);
		}
	};
	const checkIsTrading = useCallback(
		async (signal: AbortSignal) => {
			try {
				const response = await authService.getIsTrading({
					signal,
					timeout: POLL_REQUEST_TIMEOUT_MS,
				});
				if (!response || signal.aborted) return;

				const limitTotalMarketValue = response.limit_total_market_value || '500000000';
				const nextSnapshot = JSON.stringify({
					is_trading: response.is_trading,
					total_equity: response.total_equity,
					cash_available: response.cash_available,
					total_market_value: response.total_market_value,
					gain_loss_value: response.gain_loss_value,
					gain_loss_oneday_value: response.gain_loss_oneday_value,
					account_name: response.account_name,
					account_num: response.account_num,
					limit_number_stocks: response.limit_number_stocks,
					limit_total_market_value: limitTotalMarketValue,
				});

				if (nextSnapshot !== lastTradingSnapshotRef.current) {
					lastTradingSnapshotRef.current = nextSnapshot;
					setIsTrading(response.is_trading);
					setTotalEquity(response.total_equity);
					setCashAvailable(response.cash_available);
					setTotalMarketValue(response.total_market_value);
					setGainLossValue(response.gain_loss_value);
					setGainLossOneDayValue(response.gain_loss_oneday_value);
					setAccountName(response.account_name);
					setAccountNum(response.account_num);
					setLimitNumberStocks(response.limit_number_stocks);
					setLimitTotalMarketValue(limitTotalMarketValue);
				}
			} catch (error) {
				if (!signal.aborted) {
					console.error('getIsTrading error:', error);
				}
				throw error;
			}
		},
		[
			setAccountName,
			setAccountNum,
			setCashAvailable,
			setGainLossOneDayValue,
			setGainLossValue,
			setLimitNumberStocks,
			setLimitTotalMarketValue,
			setTotalEquity,
			setTotalMarketValue,
		],
	);

	useSmartPolling(checkIsTrading, {
		intervalMs: IS_TRADING_POLL_INTERVAL_MS,
		maxBackoffMs: 15000,
		pauseWhenHidden: true,
	});

	useEffect(() => {
		async function getIsBlockBuy() {
			try {
				const response = await authService.getIsBlockBuy();
				if (response) {
					setIsBlockBuy(response?.is_block_buy);
					setIsBlockSell(response?.is_block_sell);
				}
			} catch (error) {
				console.error('getIsBlockBuy error:', error);
			}
		}
		getIsBlockBuy();
	}, []);

	const fetchConfigs = useCallback(async (signal: AbortSignal) => {
		try {
			const { userConfigs: nextConfigs } = await authService.getConfig({
				signal,
				timeout: POLL_REQUEST_TIMEOUT_MS,
			});
			if (!Array.isArray(nextConfigs) || signal.aborted) return;

			const nextSnapshot = JSON.stringify(nextConfigs);
			if (nextSnapshot !== lastConfigsSnapshotRef.current) {
				lastConfigsSnapshotRef.current = nextSnapshot;
				setUserConfigs(nextConfigs);
			}
		} catch (error) {
			if (!signal.aborted) {
				console.error('fetchConfigs error:', error);
			}
			throw error;
		}
	}, []);

	const { trigger: triggerFetchConfigs } = useSmartPolling(fetchConfigs, {
		intervalMs: CONFIG_STOCK_POLL_INTERVAL_MS,
		maxBackoffMs: 15000,
		pauseWhenHidden: true,
	});

	return (
		<PageWrapper className='page-overview'>
			<Head>
				<title>Overview</title>
			</Head>
			<ModalConfirm
				isOpen={isOpen}
				setIsOpen={handleSetIsOpen}
				account={'abc'}
				isTrading={isTrading}
				onChangeStatusTrading={handleChangeStatusTrading}
			/>
			<ModalDelete
				isOpen={isOpenDelete}
				isOpenEdit={isOpenEdit}
				info={info}
				setIsOpen={setIsOpenDelete}
				options={isOptions}
				setIsOptions={setIsOptions}
				getData={triggerFetchConfigs}
			/>
			<Page>
				<div className='containerProfile'>
					<div className='wrap-profile'>
						<Profile
							totalStocksPurchased={
								userConfigs?.filter((item: any) => Number(item.volume_buy) > 0)
									.length || 0
							}
						/>
					</div>
					<div
						style={{
							display: 'flex',
							flexDirection: 'column',
							alignItems: 'center',
						}}>
						<div
							style={{
								display: 'flex',
								flexDirection: 'column',
								alignItems: 'center',
								marginBottom: '10px',
							}}>
							<h5>TRẠNG THÁI HOẠT ĐỘNG CỦA BOT</h5>
							<span>( Click để thay đổi trạng thái)</span>
						</div>
						<div className='topBuySell' style={{ display: 'flex', gap: '10px' }}>
							<StyledActionButton
								style={{ backgroundColor: !isTrading ? '#f44336' : '#4caf50' }}
								onClick={(e: any) => {
									setIsOpen(!isOpen);
								}}>
								{!isTrading ? '🛑 Đang Dừng Bot' : '⚡ Đang Chạy Bot'}
							</StyledActionButton>
							<StyledActionButton
								style={{ backgroundColor: isBlockBuy ? '#f44336' : '#4caf50' }}
								onClick={() => handleStopTrade('B')}>
								{isBlockBuy ? '🛑 Đang chặn MUA' : '⚡ Đang MUA'}
							</StyledActionButton>
							<StyledActionButton
								style={{ backgroundColor: isBlockSell ? '#f44336' : '#4caf50' }}
								onClick={() => handleStopTrade('S')}>
								{isBlockSell ? '🛑 Đang chặn BÁN' : '⚡ Đang BÁN'}
							</StyledActionButton>
						</div>
						<div style={{ marginTop: '10px' }}>
							<StyledActionButton
								style={{ backgroundColor: '#f57c00' }}
								onClick={() => handleResetBot()}>
								🔄 RESET BOT
							</StyledActionButton>
						</div>
					</div>
				</div>
				{/* <TradingView /> */}
				<div className='wrap-statics'>
					<RunBot
						isExistStock={true}
						setIsOpenEdit={setIsOpenEdit}
						isBlockBuy={isBlockBuy}
						isBlockSell={isBlockSell}
						setInfo={setInfo}
						isOpen={isOpenDelete}
						setIsOpenDelete={setIsOpenDelete}
						isOptions={isOptions}
						setIsOptions={setIsOptions}
						userConfigs={userConfigs}
					/>
				</div>
				<div className='wrap-statics'>
					<RunBot
						isExistStock={false}
						setIsOpenEdit={setIsOpenEdit}
						isBlockBuy={isBlockBuy}
						isBlockSell={isBlockSell}
						setInfo={setInfo}
						isOpen={isOpenDelete}
						setIsOpenDelete={setIsOpenDelete}
						isOptions={isOptions}
						setIsOptions={setIsOptions}
						userConfigs={userConfigs}
					/>
				</div>
				{/* <div className='wrap-statics'>
					<TableData
						setIsOpenEdit={setIsOpenEdit}
						setInfo={setInfo}
						isOpen={isOpenDelete}
						setIsOpenDelete={setIsOpenDelete}
						setIsOptions={setIsOptions}
					/>
				</div> */}

				{/* <div className='wrap-table_active_log'>
					<TableActiveLog />
				</div> */}
			</Page>
		</PageWrapper>
	);
};

export default Index;
